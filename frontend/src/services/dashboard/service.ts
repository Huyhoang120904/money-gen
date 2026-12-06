import { apiGet } from "@/lib/api";
import type { GlobalDashboardSummary, ProjectDashboardSummary } from "./types";

export const DASHBOARD_ENDPOINT = "/dashboard/summary";

export const dashboardService = {
  getGlobalSummary(options?: { signal?: AbortSignal }): Promise<GlobalDashboardSummary> {
    return apiGet<GlobalDashboardSummary>(DASHBOARD_ENDPOINT, {
      signal: options?.signal,
    });
  },
  getProjectSummary(
    projectId: string,
    options?: { signal?: AbortSignal },
  ): Promise<ProjectDashboardSummary> {
    return apiGet<ProjectDashboardSummary>(`/projects/${encodeURIComponent(projectId)}/dashboard`, {
      signal: options?.signal,
    });
  },
} as const;
