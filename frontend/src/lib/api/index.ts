export {
  DEFAULT_API_BASE_URL,
  apiClient,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  createApiClient,
  resolveApiBaseUrl,
} from "@/lib/api/client";
export {
  ApiError,
  type ApiErrorOptions,
  type ApiFieldError,
  isApiError,
  normalizeApiError,
} from "@/lib/api/error";
