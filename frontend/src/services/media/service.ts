import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { MediaChanges, MediaCreateInput, MediaFilters, MediaItem, MediaPage } from "./types";

function mediaBase(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/media`;
}

export const mediaService = {
  list(
    projectId: string,
    filters: MediaFilters,
    options?: { signal?: AbortSignal },
  ): Promise<MediaPage> {
    return apiGet<MediaPage>(mediaBase(projectId), {
      signal: options?.signal,
      params: {
        query: filters.query || undefined,
        page: filters.page,
        page_size: filters.pageSize,
      },
    });
  },
  get(projectId: string, mediaId: string, options?: { signal?: AbortSignal }): Promise<MediaItem> {
    return apiGet<MediaItem>(`${mediaBase(projectId)}/${encodeURIComponent(mediaId)}`, {
      signal: options?.signal,
    });
  },
  create(projectId: string, payload: MediaCreateInput): Promise<MediaItem> {
    return apiPost<MediaItem, MediaCreateInput>(mediaBase(projectId), payload);
  },
  update(projectId: string, mediaId: string, changes: MediaChanges): Promise<MediaItem> {
    return apiPatch<MediaItem, MediaChanges>(
      `${mediaBase(projectId)}/${encodeURIComponent(mediaId)}`,
      changes,
    );
  },
  remove(projectId: string, mediaId: string): Promise<void> {
    return apiDelete<void>(`${mediaBase(projectId)}/${encodeURIComponent(mediaId)}`);
  },
};
