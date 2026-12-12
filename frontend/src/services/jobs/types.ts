import type { ProcessingMode } from "@/services/profiles";

export type HardwareProfile = "cpu" | "cuda_8gb";
export type JobStatus =
  | "queued"
  | "running"
  | "completed"
  | "needs_review"
  | "failed"
  | "cancelled";

export interface JobRecord {
  id: string;
  project_id: string;
  media_id: string;
  processing_profile_id: string;
  mode: ProcessingMode;
  status: JobStatus;
  profile: HardwareProfile;
  options_json: Record<string, unknown>;
  idempotency_key: string | null;
  lease_version: number;
  lease_expires_at: string | null;
  cancel_requested_at: string | null;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobPage {
  items: JobRecord[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface JobCreateInput {
  processing_profile_id?: string | null;
  profile?: HardwareProfile | null;
  options?: Record<string, unknown>;
}

export interface JobFilters {
  mediaId?: string;
  status?: JobStatus | "";
  page: number;
  pageSize: number;
}
