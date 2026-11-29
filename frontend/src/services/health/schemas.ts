export type HealthStatus = "ok" | string;
export type DatabaseHealthStatus = "connected" | "disconnected" | string;

/** Mirrors backend/app/schemas/health.py -> HealthResponse */
export interface HealthResponse {
  status: HealthStatus;
  service: string;
  environment: string;
  database: DatabaseHealthStatus;
  detail: string | null;
}
