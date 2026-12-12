import { apiGet, apiPatch } from "@/lib/api";
import type { AppSettings, AppSettingsChanges, InputVideoListResponse } from "./types";

export const SETTINGS_ENDPOINT = "/settings";

export const settingsService = {
  get(options?: { signal?: AbortSignal }): Promise<AppSettings> {
    return apiGet<AppSettings>(SETTINGS_ENDPOINT, { signal: options?.signal });
  },
  update(changes: AppSettingsChanges): Promise<AppSettings> {
    return apiPatch<AppSettings, AppSettingsChanges>(SETTINGS_ENDPOINT, changes);
  },
  listInputVideos(options?: { signal?: AbortSignal }): Promise<InputVideoListResponse> {
    return apiGet<InputVideoListResponse>(`${SETTINGS_ENDPOINT}/input/videos`, {
      signal: options?.signal,
    });
  },
};
