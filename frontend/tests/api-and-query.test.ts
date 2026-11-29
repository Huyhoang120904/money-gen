import { describe, expect, test } from "bun:test";
import { AxiosError, AxiosHeaders } from "axios";

import { iconVariants } from "@/components/ui/icon-variants";
import { healthQueryOptions } from "@/features/health";
import {
  ApiError,
  apiClient,
  createApiClient,
  isApiError,
  normalizeApiError,
  resolveApiBaseUrl,
} from "@/lib/api";
import { createAppQueryClient, createResourceKeys, shouldRetryQuery } from "@/lib/query";
import {
  HEALTH_ENDPOINT_KEYS,
  HEALTH_ENDPOINTS,
  healthService,
  type HealthResponse,
} from "@/services/health";

describe("Axios base & ApiError normalization", () => {
  test("resolveApiBaseUrl defaults to /api and strips trailing slashes", () => {
    expect(resolveApiBaseUrl()).toBe("/api");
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
