import { queryOptions } from "@tanstack/react-query";

import { dashboardService } from "@/services/dashboard";

export const DASHBOARD_QUERY_KEYS = {
  all: ["dashboard"] as const,
  global: () => ["dashboard", "global"] as const,
  project: (projectId: string) => ["dashboard", "project", projectId] as const,
} as const;

export const globalDashboardQueryOptions = () =>
  queryOptions({
    queryKey: DASHBOARD_QUERY_KEYS.global(),
    queryFn: ({ signal }) => dashboardService.getGlobalSummary({ signal }),
  });

export const projectDashboardQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: DASHBOARD_QUERY_KEYS.project(projectId),
    queryFn: ({ signal }) => dashboardService.getProjectSummary(projectId, { signal }),
    enabled: Boolean(projectId),
  });
