import { apiGet, apiPatch, apiPost } from "@/lib/api";
import type { ProcessingProfile, ProfileChanges, ProfileCreateInput } from "./types";

function profilesBase(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/profiles`;
}

export const profilesService = {
  list(
    projectId: string,
    options?: { archived?: boolean | null; signal?: AbortSignal },
  ): Promise<ProcessingProfile[]> {
    return apiGet<ProcessingProfile[]>(profilesBase(projectId), {
      signal: options?.signal,
      params: options?.archived === undefined ? undefined : { archived: options.archived },
    });
  },
  create(projectId: string, payload: ProfileCreateInput): Promise<ProcessingProfile> {
    return apiPost<ProcessingProfile, ProfileCreateInput>(profilesBase(projectId), payload);
  },
  update(
    projectId: string,
    profileId: string,
    changes: ProfileChanges,
  ): Promise<ProcessingProfile> {
    return apiPatch<ProcessingProfile, ProfileChanges>(
      `${profilesBase(projectId)}/${encodeURIComponent(profileId)}`,
      changes,
    );
  },
};
