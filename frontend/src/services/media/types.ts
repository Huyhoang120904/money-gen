export type MediaSourceType = "manual" | "input_dir" | "upload";

export interface MediaItem {
  id: string;
  project_id: string;
  name: string;
  source_type: MediaSourceType;
  source_filename: string | null;
  source_path: string | null;
  byte_size: number | null;
  duration_ms: number;
  timeline_version: number;
  transcript_fingerprint: string | null;
  metadata_json: Record<string, unknown>;
  speakers_count: number;
  latest_job_id: string | null;
  latest_job_status: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaPage {
  items: MediaItem[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface MediaCreateInput {
  name?: string | null;
  source_type?: MediaSourceType;
  source_relative_path?: string | null;
  source_filename?: string | null;
  duration_ms?: number;
  metadata_json?: Record<string, unknown>;
}

export interface MediaChanges {
  name?: string;
  source_filename?: string | null;
  duration_ms?: number;
  metadata_json?: Record<string, unknown>;
}

export interface MediaFilters {
  query: string;
  page: number;
  pageSize: number;
}
