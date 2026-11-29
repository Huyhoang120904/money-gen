import axios from "axios";

export interface ApiErrorOptions {
  status?: number;
  code?: string;
  detail?: unknown;
  isNetworkError?: boolean;
  isTimeout?: boolean;
  isCanceled?: boolean;
  cause?: unknown;
}

interface ValidationErrorItem {
  msg?: unknown;
  loc?: unknown;
}

interface ErrorResponseShape {
  code?: unknown;
  message?: unknown;
  detail?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: unknown;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;
  readonly isCanceled: boolean;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "UNKNOWN_ERROR";
    this.detail = options.detail ?? null;
    this.isNetworkError = options.isNetworkError ?? false;
    this.isTimeout = options.isTimeout ?? false;
    this.isCanceled = options.isCanceled ?? false;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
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
  detail: unknown;
} {
  if (!data || typeof data !== "object") {
    return {
      code: null,
      message: typeof data === "string" && data.trim().length > 0 ? data : null,
      detail: data ?? null,
    };
  }

  const body = data as ErrorResponseShape;
  const code = typeof body.code === "string" && body.code.length > 0 ? body.code : null;
  const message =
    (typeof body.message === "string" && body.message.trim().length > 0 ? body.message : null) ??
    extractMessageFromDetail(body.detail);

  return {
    code,
    message,
    detail: body.detail ?? data,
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

    const { status, statusText, data } = error.response;
    const parsed = parseErrorBody(data);
    const fallbackMessage = statusText ? `HTTP ${status} ${statusText}` : `HTTP ${status}`;

    return new ApiError(parsed.message ?? fallbackMessage, {
      status,
      code: parsed.code ?? `HTTP_${status}`,
      detail: parsed.detail,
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
