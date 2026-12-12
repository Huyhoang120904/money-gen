import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { mediaService, type MediaFilters } from "@/services/media";
import { speakersService } from "@/services/speakers";

export const MEDIA_QUERY_KEYS = {
  all: ["media"] as const,
  list: (projectId: string, filters: MediaFilters) => ["media", projectId, { ...filters }] as const,
  detail: (projectId: string, mediaId: string) => ["media", projectId, mediaId, "detail"] as const,
  speakers: (projectId: string, mediaId: string) =>
    ["media", projectId, mediaId, "speakers"] as const,
};

export const projectMediaQueryOptions = (projectId: string, filters: MediaFilters) =>
  queryOptions({
    queryKey: MEDIA_QUERY_KEYS.list(projectId, filters),
    queryFn: ({ signal }) => mediaService.list(projectId, filters, { signal }),
    placeholderData: keepPreviousData,
    enabled: Boolean(projectId),
  });

export const mediaDetailQueryOptions = (projectId: string, mediaId: string) =>
  queryOptions({
    queryKey: MEDIA_QUERY_KEYS.detail(projectId, mediaId),
    queryFn: ({ signal }) => mediaService.get(projectId, mediaId, { signal }),
    enabled: Boolean(projectId && mediaId),
  });

export const mediaSpeakersQueryOptions = (projectId: string, mediaId: string) =>
  queryOptions({
    queryKey: MEDIA_QUERY_KEYS.speakers(projectId, mediaId),
    queryFn: ({ signal }) => speakersService.list(projectId, mediaId, { signal }),
    enabled: Boolean(projectId && mediaId),
  });
