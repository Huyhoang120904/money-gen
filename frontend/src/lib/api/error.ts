import axios from "axios";

export interface ApiFieldError {
  field: string;
  code: string;
  message: string;
}

export interface ApiErrorOptions {
  status?: number;
  code?: string;
  detail?: unknown;
  requestId?: string | null;
  fieldErrors?: ApiFieldError[];
  isNetworkError?: boolean;
  isTimeout?: boolean;
  isCanceled?: boolean;
  cause?: unknown;
}

interface ValidationErrorItem {
  msg?: unknown;
  loc?: unknown;
}

interface StructuredErrorDetail {
  code?: unknown;
  message?: unknown;
}

interface UnifiedErrorEnvelope {
  code?: unknown;
  message?: unknown;
  request_id?: unknown;
  errors?: unknown;
  detail?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: unknown;
  readonly requestId: string | null;
  readonly fieldErrors: ApiFieldError[];
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;
  readonly isCanceled: boolean;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "UNKNOWN_ERROR";
    this.detail = options.detail ?? null;
    this.requestId = options.requestId ?? null;
    this.fieldErrors = options.fieldErrors ?? [];
    this.isNetworkError = options.isNetworkError ?? false;
    this.isTimeout = options.isTimeout ?? false;
    this.isCanceled = options.isCanceled ?? false;
  }

  getFieldError(field: string): string | null {
    const match = this.fieldErrors.find((entry) => entry.field === field);
    return match ? match.message : null;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function parseFieldErrors(rawErrors: unknown): ApiFieldError[] {
  if (!Array.isArray(rawErrors)) {
    return [];
  }
  const parsed: ApiFieldError[] = [];
  for (const item of rawErrors) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const candidate = item as Record<string, unknown>;
    const field = typeof candidate.field === "string" ? candidate.field : "";
    const code = typeof candidate.code === "string" ? candidate.code : "INVALID_VALUE";
    const message = typeof candidate.message === "string" ? candidate.message : "";
    if (message) {
      parsed.push({ field, code, message });
    }
  }
  return parsed;
}

function extractMessageFromDetail(detail: unknown): string | null {
  if (typeof detail === "string" && detail.trim().length > 0) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }
        if (item && typeof item === "object" && "msg" in item) {
          const entry = item as ValidationErrorItem;
          return typeof entry.msg === "string" ? entry.msg : null;
        }
        return null;
      })
      .filter((msg): msg is string => Boolean(msg));
    if (messages.length > 0) {
      return messages.join("; ");
    }
  }
  return null;
}

function parseErrorBody(data: unknown): {
  code: string | null;
  message: string | null;
  requestId: string | null;
  fieldErrors: ApiFieldError[];
  detail: unknown;
} {
  if (!data || typeof data !== "object") {
    return {
      code: null,
      message: typeof data === "string" && data.trim().length > 0 ? data : null,
      requestId: null,
      fieldErrors: [],
      detail: data ?? null,
    };
  }

  const body = data as UnifiedErrorEnvelope;
  const nestedDetail =
    body.detail && typeof body.detail === "object" ? (body.detail as StructuredErrorDetail) : null;

  const code =
    (typeof body.code === "string" && body.code.length > 0 ? body.code : null) ??
    (typeof nestedDetail?.code === "string" && nestedDetail.code.length > 0
      ? nestedDetail.code
      : null);

  const message =
    (typeof body.message === "string" && body.message.trim().length > 0 ? body.message : null) ??
    (typeof nestedDetail?.message === "string" && nestedDetail.message.trim().length > 0
      ? nestedDetail.message
      : null) ??
    extractMessageFromDetail(body.detail);

  const requestId =
    typeof body.request_id === "string" && body.request_id.length > 0 ? body.request_id : null;

  const fieldErrors = parseFieldErrors(body.errors);

  return {
    code,
    message,
    requestId,
    fieldErrors,
    detail: body.detail ?? body.errors ?? data,
  };
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
      return new ApiError("Request canceled", {
        code: "REQUEST_CANCELED",
        isCanceled: true,
        cause: error,
      });
    }

    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new ApiError("Request timed out", {
        code: "REQUEST_TIMEOUT",
        isNetworkError: true,
        isTimeout: true,
        cause: error,
      });
    }

    if (!error.response) {
      return new ApiError(error.message || "Network error: unable to reach server", {
        code: "NETWORK_ERROR",
        isNetworkError: true,
        cause: error,
      });
    }

    const { status, statusText, data, headers } = error.response;
    const parsed = parseErrorBody(data);
    const headerReqId =
      headers && typeof headers["x-request-id"] === "string" ? headers["x-request-id"] : null;
    const fallbackMessage = statusText ? `HTTP ${status} ${statusText}` : `HTTP ${status}`;

    return new ApiError(parsed.message ?? fallbackMessage, {
      status,
      code: parsed.code ?? `HTTP_${status}`,
      detail: parsed.detail,
      requestId: parsed.requestId ?? headerReqId,
      fieldErrors: parsed.fieldErrors,
      cause: error,
    });
  }

  if (error instanceof Error) {
    return new ApiError(error.message || "Unexpected error", {
      code: "UNEXPECTED_ERROR",
      cause: error,
    });
  }

  return new ApiError("Unexpected error", {
    code: "UNEXPECTED_ERROR",
    detail: error,
  });
}
