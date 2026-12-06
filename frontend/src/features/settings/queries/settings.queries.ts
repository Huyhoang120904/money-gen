import { queryOptions } from "@tanstack/react-query";

import { settingsService } from "@/services/settings";

export const SETTINGS_QUERY_KEYS = {
  all: ["settings"] as const,
  detail: () => ["settings", "detail"] as const,
  inputVideos: () => ["settings", "input-videos"] as const,
};

export const settingsQueryOptions = () =>
  queryOptions({
    queryKey: SETTINGS_QUERY_KEYS.detail(),
    queryFn: ({ signal }) => settingsService.get({ signal }),
  });

export const inputVideosQueryOptions = () =>
  queryOptions({
    queryKey: SETTINGS_QUERY_KEYS.inputVideos(),
    queryFn: ({ signal }) => settingsService.listInputVideos({ signal }),
  });
