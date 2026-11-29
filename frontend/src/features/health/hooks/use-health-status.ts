import { useHealthQuery } from "@/features/health/queries";
import { isApiError } from "@/lib/api";

export function useHealthStatus() {
  const query = useHealthQuery();
  const health = query.data ?? null;
  const isLoading = query.isPending || query.isFetching;
  const isBackendUp = health?.status === "ok";
  const isDbConnected = health?.database === "connected";
  const errorMessage = query.error
    ? isApiError(query.error)
      ? `${query.error.code}: ${query.error.message}`
      : query.error.message
    : null;

  return {
    health,
    isLoading,
    isBackendUp,
    isDbConnected,
    errorMessage,
    refresh: () => query.refetch(),
  };
}
