import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { jobsService, type JobFilters } from "@/services/jobs";

export const JOB_QUERY_KEYS = {
  all: ["jobs"] as const,
  list: (projectId: string, filters: JobFilters) => ["jobs", projectId, { ...filters }] as const,
  detail: (jobId: string) => ["jobs", "detail", jobId] as const,
};

export const projectJobsQueryOptions = (projectId: string, filters: JobFilters) =>
  queryOptions({
    queryKey: JOB_QUERY_KEYS.list(projectId, filters),
    queryFn: ({ signal }) => jobsService.listByProject(projectId, filters, { signal }),
    placeholderData: keepPreviousData,
    enabled: Boolean(projectId),
  });
