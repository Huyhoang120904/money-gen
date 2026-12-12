import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { MediaSpeaker, SpeakerChanges, SpeakerCreateInput } from "./types";

function speakersBase(projectId: string, mediaId: string): string {
  return `/projects/${encodeURIComponent(projectId)}/media/${encodeURIComponent(mediaId)}/speakers`;
}

export const speakersService = {
  list(
    projectId: string,
    mediaId: string,
    options?: { signal?: AbortSignal },
  ): Promise<MediaSpeaker[]> {
    return apiGet<MediaSpeaker[]>(speakersBase(projectId, mediaId), {
      signal: options?.signal,
    });
  },
  create(projectId: string, mediaId: string, payload: SpeakerCreateInput): Promise<MediaSpeaker> {
    return apiPost<MediaSpeaker, SpeakerCreateInput>(speakersBase(projectId, mediaId), payload);
  },
  update(
    projectId: string,
    mediaId: string,
    speakerId: string,
    changes: SpeakerChanges,
  ): Promise<MediaSpeaker> {
    return apiPatch<MediaSpeaker, SpeakerChanges>(
      `${speakersBase(projectId, mediaId)}/${encodeURIComponent(speakerId)}`,
      changes,
    );
  },
  remove(projectId: string, mediaId: string, speakerId: string): Promise<void> {
    return apiDelete<void>(`${speakersBase(projectId, mediaId)}/${encodeURIComponent(speakerId)}`);
  },
};
