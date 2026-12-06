import { queryOptions } from "@tanstack/react-query";

import { profilesService } from "@/services/profiles";

export const PROFILE_QUERY_KEYS = {
  all: ["profiles"] as const,
  list: (projectId: string, archived: boolean) => ["profiles", projectId, { archived }] as const,
};

export const projectProfilesQueryOptions = (projectId: string, archived: boolean = false) =>
  queryOptions({
    queryKey: PROFILE_QUERY_KEYS.list(projectId, archived),
    queryFn: ({ signal }) => profilesService.list(projectId, { archived, signal }),
    enabled: Boolean(projectId),
  });
