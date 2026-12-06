import { apiClient, apiGet, apiPost } from "@/lib/api";
import type {
  Project,
  ProjectChanges,
  ProjectFilters,
  ProjectInput,
  ProjectPage,
  ProjectWithEtag,
} from "./types";

export const PROJECTS_ENDPOINT = "/projects";

function extractEtag(headers: Record<string, unknown> | undefined): string | null {
  if (!headers) return null;
  const value = headers.etag ?? headers.ETag;
  return typeof value === "string" && value.length > 0 ? value : null;
}

export const projectsService = {
  list(filters: ProjectFilters, options?: { signal?: AbortSignal }): Promise<ProjectPage> {
    return apiGet<ProjectPage>(PROJECTS_ENDPOINT, {
      signal: options?.signal,
      params: {
        archived: filters.archived,
        query: filters.query || undefined,
        page: filters.page,
        page_size: filters.pageSize,
      },
    });
  },
  get(projectId: string, options?: { signal?: AbortSignal }): Promise<Project> {
    return apiGet<Project>(`${PROJECTS_ENDPOINT}/${encodeURIComponent(projectId)}`, {
      signal: options?.signal,
    });
  },
  async getWithEtag(
    projectId: string,
    options?: { signal?: AbortSignal },
  ): Promise<ProjectWithEtag> {
    const response = await apiClient.get<Project>(
      `${PROJECTS_ENDPOINT}/${encodeURIComponent(projectId)}`,
      { signal: options?.signal },
    );
    return {
      project: response.data,
      etag: extractEtag(response.headers as Record<string, unknown>),
    };
  },
  create(project: ProjectInput): Promise<Project> {
    return apiPost<Project, ProjectInput>(PROJECTS_ENDPOINT, project);
  },
  async update(
    projectId: string,
    changes: ProjectChanges,
    options?: { ifMatch?: string | null; signal?: AbortSignal },
  ): Promise<Project> {
    const response = await apiClient.patch<Project>(
      `${PROJECTS_ENDPOINT}/${encodeURIComponent(projectId)}`,
      changes,
      {
        signal: options?.signal,
        headers: options?.ifMatch ? { "If-Match": options.ifMatch } : undefined,
      },
    );
    return response.data;
  },
};
