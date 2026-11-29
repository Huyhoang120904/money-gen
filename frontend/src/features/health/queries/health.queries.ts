import { queryOptions, useQuery } from "@tanstack/react-query";

import { HEALTH_ENDPOINT_KEYS, healthService } from "@/services/health";

export const healthQueryOptions = () =>
  queryOptions({
    queryKey: HEALTH_ENDPOINT_KEYS.status(),
    queryFn: ({ signal }) => healthService.getStatus({ signal }),
    retry: false,
    staleTime: 10_000,
  });

export function useHealthQuery() {
  return useQuery(healthQueryOptions());
}
