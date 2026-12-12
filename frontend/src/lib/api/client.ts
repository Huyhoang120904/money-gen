import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

import { normalizeApiError } from "@/lib/api/error";

const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000/api";

export function resolveApiBaseUrl(configured?: string): string {
  const candidate = configured ?? import.meta.env?.VITE_API_BASE_URL;
  if (typeof candidate === "string" && candidate.trim().length > 0) {
    return candidate.trim().replace(/\/+$/, "");
  }
  return DEFAULT_API_BASE_URL;
}

function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function attachRequestDefaults(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  if (!config.headers.has("X-Request-Id")) {
    config.headers.set("X-Request-Id", createRequestId());
  }
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    config.headers.delete("Content-Type");
  }
  return config;
}

export function createApiClient(baseURL: string = resolveApiBaseUrl()): AxiosInstance {
  const instance = axios.create({
    baseURL,
    timeout: DEFAULT_TIMEOUT_MS,
    headers: {
      Accept: "application/json",
    },
  });

  instance.interceptors.request.use(attachRequestDefaults);
  instance.interceptors.response.use(
    (response) => response,
    (error: unknown) => Promise.reject(normalizeApiError(error)),
  );

  return instance;
}

export const apiClient = createApiClient();

export async function apiGet<TResponse>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<TResponse> {
  const response = await apiClient.get<TResponse>(url, config);
  return response.data;
}

export async function apiPost<TResponse, TBody = unknown>(
  url: string,
  data?: TBody,
  config?: AxiosRequestConfig<TBody>,
): Promise<TResponse> {
  const response = await apiClient.post<TResponse>(url, data, config);
  return response.data;
}

export async function apiPut<TResponse, TBody = unknown>(
  url: string,
  data?: TBody,
  config?: AxiosRequestConfig<TBody>,
): Promise<TResponse> {
  const response = await apiClient.put<TResponse>(url, data, config);
  return response.data;
}

export async function apiPatch<TResponse, TBody = unknown>(
  url: string,
  data?: TBody,
  config?: AxiosRequestConfig<TBody>,
): Promise<TResponse> {
  const response = await apiClient.patch<TResponse>(url, data, config);
  return response.data;
}

export async function apiDelete<TResponse = void>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<TResponse> {
  const response = await apiClient.delete<TResponse>(url, config);
  return response.data;
}
