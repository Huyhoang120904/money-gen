import { useQuery } from "@tanstack/react-query";

import { globalDashboardQueryOptions, projectDashboardQueryOptions } from "../queries";

export function useGlobalDashboardSummary() {
  return useQuery(globalDashboardQueryOptions());
}

export function useProjectDashboardSummary(projectId: string) {
  return useQuery(projectDashboardQueryOptions(projectId));
}
