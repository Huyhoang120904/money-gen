import { apiGet } from "@/lib/api";
import { HEALTH_ENDPOINTS } from "@/services/health/endpoints";
import type { HealthResponse } from "@/services/health/schemas";

export interface FetchHealthOptions {
  signal?: AbortSignal;
}

export const healthService = {
  getStatus(options?: FetchHealthOptions): Promise<HealthResponse> {
    return apiGet<HealthResponse>(HEALTH_ENDPOINTS.status, {
      signal: options?.signal,
    });
  },
} as const;
