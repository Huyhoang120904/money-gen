export const HEALTH_ENDPOINTS = {
  status: "/health",
} as const;

export const HEALTH_ENDPOINT_KEYS = {
  all: ["health"] as const,
  status: () => ["health", "status"] as const,
} as const;
