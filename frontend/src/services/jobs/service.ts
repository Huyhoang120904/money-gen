import { apiGet, apiPost } from "@/lib/api";
import type { JobCreateInput, JobFilters, JobPage, JobRecord } from "./types";

function createIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export const jobsService = {
  listByProject(
    projectId: string,
    filters: JobFilters,
    options?: { signal?: AbortSignal },
  ): Promise<JobPage> {
    return apiGet<JobPage>(`/projects/${encodeURIComponent(projectId)}/jobs`, {
      signal: options?.signal,
      params: {
        media_id: filters.mediaId || undefined,
        status: filters.status || undefined,
        page: filters.page,
        page_size: filters.pageSize,
      },
    });
  },
  get(jobId: string, options?: { signal?: AbortSignal }): Promise<JobRecord> {
    return apiGet<JobRecord>(`/jobs/${encodeURIComponent(jobId)}`, {
      signal: options?.signal,
    });
  },
  create(
    projectId: string,
    mediaId: string,
    payload: JobCreateInput,
    options?: { idempotencyKey?: string },
  ): Promise<JobRecord> {
    return apiPost<JobRecord, JobCreateInput>(
      `/projects/${encodeURIComponent(projectId)}/media/${encodeURIComponent(mediaId)}/jobs`,
      payload,
      {
        headers: {
          "Idempotency-Key": options?.idempotencyKey ?? createIdempotencyKey(),
        },
      },
    );
  },
  cancel(jobId: string): Promise<JobRecord> {
    return apiPost<JobRecord>(`/jobs/${encodeURIComponent(jobId)}/cancel`);
  },
};
