import { describe, expect, test } from "bun:test";
import { AxiosError, AxiosHeaders } from "axios";

import { iconVariants } from "@/components/ui/icon-variants";
import { healthQueryOptions } from "@/features/health";
import { PROJECT_QUERY_KEYS, projectsListQueryOptions } from "@/features/projects";
import {
  ApiError,
  DEFAULT_API_BASE_URL,
  apiClient,
  createApiClient,
  isApiError,
  normalizeApiError,
  resolveApiBaseUrl,
} from "@/lib/api";
import { formatBytes, formatDurationMs } from "@/lib/format";
import { createAppQueryClient, createResourceKeys, shouldRetryQuery } from "@/lib/query";
import { jobsService } from "@/services/jobs";
import { projectsService } from "@/services/projects";
import {
  HEALTH_ENDPOINT_KEYS,
  HEALTH_ENDPOINTS,
  healthService,
  type HealthResponse,
} from "@/services/health";

describe("Axios base & ApiError normalization", () => {
  test("resolveApiBaseUrl defaults to direct backend URL and strips trailing slashes", () => {
    expect(resolveApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);
    expect(resolveApiBaseUrl()).toBe("http://127.0.0.1:8000/api");
    expect(resolveApiBaseUrl("http://localhost:8000/api///")).toBe("http://localhost:8000/api");
  });

  test("createApiClient attaches X-Request-Id and normalizes HTTP errors", async () => {
    let capturedRequestId: string | undefined;
    let capturedContentType: unknown;

    const client = createApiClient("http://localhost:8000/api");
    client.defaults.adapter = async (config) => {
      capturedRequestId = config.headers.get("X-Request-Id")?.toString();
      capturedContentType = config.headers.get("Content-Type");

      throw new AxiosError("Conflict", "ERR_BAD_REQUEST", config, undefined, {
        status: 409,
        statusText: "Conflict",
        headers: new AxiosHeaders(),
        config,
        data: {
          code: "REVISION_CONFLICT",
          message: "Timeline revision is stale",
          detail: { expected: 3, actual: 4 },
        },
      });
    };

    try {
      await client.post("/projects/1/segments/2", { text: "hello" });
      expect.unreachable("Expected ApiError to be thrown");
    } catch (error) {
      expect(isApiError(error)).toBe(true);
      if (isApiError(error)) {
        expect(error.status).toBe(409);
        expect(error.code).toBe("REVISION_CONFLICT");
        expect(error.message).toBe("Timeline revision is stale");
        expect(error.detail).toEqual({ expected: 3, actual: 4 });
      }
    }

    expect(capturedRequestId).toBeTruthy();
    expect(capturedContentType).toBe("application/json");
  });

  test("normalizeApiError handles FastAPI validation arrays, timeouts, and cancellations", () => {
    const headers = new AxiosHeaders();
    const validationErr = new AxiosError(
      "Unprocessable",
      "ERR_BAD_REQUEST",
      { headers },
      undefined,
      {
        status: 422,
        statusText: "Unprocessable Content",
        headers,
        config: { headers },
        data: {
          detail: [{ loc: ["body", "name"], msg: "Field required" }],
        },
      },
    );

    const normalizedValidation = normalizeApiError(validationErr);
    expect(normalizedValidation.status).toBe(422);
    expect(normalizedValidation.code).toBe("HTTP_422");
    expect(normalizedValidation.message).toBe("Field required");

    const timeoutErr = normalizeApiError(new AxiosError("timeout", "ECONNABORTED", { headers }));
    expect(timeoutErr.isTimeout).toBe(true);
    expect(timeoutErr.isNetworkError).toBe(true);
    expect(timeoutErr.code).toBe("REQUEST_TIMEOUT");

    const canceledErr = normalizeApiError(new AxiosError("canceled", "ERR_CANCELED", { headers }));
    expect(canceledErr.isCanceled).toBe(true);
    expect(canceledErr.code).toBe("REQUEST_CANCELED");
  });

  test("normalizeApiError preserves structured backend error codes", () => {
    const normalized = normalizeApiError({
      isAxiosError: true,
      message: "Request failed",
      response: {
        status: 409,
        statusText: "Conflict",
        data: {
          detail: {
            code: "GPU_UNAVAILABLE",
            message: "CUDA runtime chưa khả dụng.",
          },
        },
      },
    });

    expect(normalized.code).toBe("GPU_UNAVAILABLE");
    expect(normalized.message).toBe("CUDA runtime chưa khả dụng.");
  });
});

describe("React Query base & resource keys", () => {
  test("shouldRetryQuery skips 4xx client errors and canceled requests", () => {
    expect(shouldRetryQuery(0, new ApiError("Not found", { status: 404, code: "HTTP_404" }))).toBe(
      false,
    );
    expect(shouldRetryQuery(0, new ApiError("Conflict", { status: 409, code: "CONFLICT" }))).toBe(
      false,
    );
    expect(shouldRetryQuery(0, new ApiError("Canceled", { isCanceled: true }))).toBe(false);

    expect(
      shouldRetryQuery(0, new ApiError("Rate limited", { status: 429, code: "HTTP_429" })),
    ).toBe(true);
    expect(
      shouldRetryQuery(0, new ApiError("Server error", { status: 503, code: "HTTP_503" })),
    ).toBe(true);
    expect(
      shouldRetryQuery(2, new ApiError("Server error", { status: 503, code: "HTTP_503" })),
    ).toBe(false);
  });

  test("createAppQueryClient sets conservative studio defaults", () => {
    const qc = createAppQueryClient();
    const defaults = qc.getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(30_000);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
    expect(defaults.mutations?.retry).toBe(false);
  });

  test("createResourceKeys produces deterministic query keys", () => {
    const customKeys = createResourceKeys("projects");
    expect(customKeys.all).toEqual(["projects"]);
    expect(customKeys.detail(7)).toEqual(["projects", "detail", 7]);
    expect(customKeys.list({ archived: false })).toEqual(["projects", "list", { archived: false }]);
  });
});

describe("Service module (health) & feature queries", () => {
  test("HEALTH_ENDPOINTS, HEALTH_ENDPOINT_KEYS, and healthQueryOptions align", () => {
    expect(HEALTH_ENDPOINTS.status).toBe("/health");
    expect(HEALTH_ENDPOINT_KEYS.all).toEqual(["health"]);
    expect(HEALTH_ENDPOINT_KEYS.status()).toEqual(["health", "status"]);

    const options = healthQueryOptions();
    expect(options.queryKey).toEqual(HEALTH_ENDPOINT_KEYS.status());
    expect(options.retry).toBe(false);
  });

  test("healthService.getStatus fetches from HEALTH_ENDPOINTS.status via apiClient", async () => {
    const originalAdapter = apiClient.defaults.adapter;
    const mockPayload: HealthResponse = {
      status: "ok",
      service: "Dubbing V2 API",
      environment: "test",
      database: "connected",
      detail: null,
    };

    let requestedUrl: string | undefined;
    apiClient.defaults.adapter = async (config) => {
      requestedUrl = config.url;
      return {
        data: mockPayload,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        config,
      };
    };

    try {
      const result = await healthService.getStatus();
      expect(requestedUrl).toBe(HEALTH_ENDPOINTS.status);
      expect(result).toEqual(mockPayload);
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });
});

describe("Lucide Icon variants", () => {
  test("iconVariants applies size and tone classes", () => {
    const classes = iconVariants({ size: "lg", tone: "destructive" });
    expect(classes).toContain("size-5");
    expect(classes).toContain("text-destructive");
  });
});

describe("Unified ErrorEnvelope, ETag, Idempotency-Key & format helpers", () => {
  test("normalizeApiError extracts request_id and fieldErrors from top-level envelope", () => {
    const err = normalizeApiError({
      isAxiosError: true,
      message: "Unprocessable",
      response: {
        status: 422,
        statusText: "Unprocessable Content",
        headers: { "x-request-id": "req-abc-123" },
        data: {
          code: "INVALID_PATH",
          message: "Thư mục input không tồn tại.",
          request_id: "req-abc-123",
          errors: [
            {
              field: "input_directory",
              code: "INVALID_PATH",
              message: "Không thể mở thư mục input",
            },
          ],
        },
      },
    });

    expect(err.code).toBe("INVALID_PATH");
    expect(err.requestId).toBe("req-abc-123");
    expect(err.fieldErrors).toHaveLength(1);
    expect(err.getFieldError("input_directory")).toBe("Không thể mở thư mục input");
    expect(err.getFieldError("output_directory")).toBeNull();
  });

  test("projectsService forwards If-Match and extracts ETag; jobsService attaches Idempotency-Key", async () => {
    const originalAdapter = apiClient.defaults.adapter;
    const seenHeaders: Array<Record<string, unknown>> = [];

    apiClient.defaults.adapter = async (config) => {
      seenHeaders.push({
        url: config.url,
        ifMatch: config.headers.get("If-Match"),
        idemKey: config.headers.get("Idempotency-Key"),
      });
      return {
        data: {
          id: "7",
          name: "Demo",
          description: null,
          archived_at: null,
          created_at: "2026-12-06T00:00:00Z",
          updated_at: "2026-12-06T00:00:00Z",
          media_count: 1,
          active_jobs_count: 0,
          profiles_count: 1,
          completed_jobs_count: 0,
        },
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders({ etag: '"project-7-deadbeef"' }),
        config,
      };
    };

    try {
      const detail = await projectsService.getWithEtag("7");
      expect(detail.etag).toBe('"project-7-deadbeef"');
      await projectsService.update("7", { name: "Renamed" }, { ifMatch: detail.etag });
      expect(seenHeaders[1]?.ifMatch).toBe('"project-7-deadbeef"');

      await jobsService.create("7", "10", { profile: "cpu" });
      expect(typeof seenHeaders[2]?.idemKey).toBe("string");
      expect(String(seenHeaders[2]?.idemKey).length).toBeGreaterThan(6);
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }

    const opts = projectsListQueryOptions({ archived: false, query: "", page: 1, pageSize: 9 });
    expect(opts.queryKey).toEqual(
      PROJECT_QUERY_KEYS.list({ archived: false, query: "", page: 1, pageSize: 9 }),
    );
  });

  test("formatDurationMs and formatBytes format studio values cleanly", () => {
    expect(formatDurationMs(0)).toBe("00:00");
    expect(formatDurationMs(427_000)).toBe("07:07");
    expect(formatDurationMs(3_665_000)).toBe("01:01:05");
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024 * 1024 * 2)).toBe("2.0 MB");
  });
});
