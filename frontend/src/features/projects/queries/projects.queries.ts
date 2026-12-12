import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { createResourceKeys } from "@/lib/query";
import { projectsService } from "@/services/projects";
import type { ProjectFilters } from "@/services/projects";

export const PROJECT_QUERY_KEYS = createResourceKeys("projects");

export const projectsListQueryOptions = (filters: ProjectFilters) =>
  queryOptions({
    queryKey: PROJECT_QUERY_KEYS.list({ ...filters }),
    queryFn: ({ signal }) => projectsService.list(filters, { signal }),
    placeholderData: keepPreviousData,
  });

export const projectDetailQueryOptions = (projectId: string) =>
  queryOptions({
    queryKey: PROJECT_QUERY_KEYS.detail(projectId),
    queryFn: ({ signal }) => projectsService.getWithEtag(projectId, { signal }),
    enabled: Boolean(projectId),
  });
