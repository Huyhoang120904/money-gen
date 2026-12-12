export type ProcessingMode = "sub" | "dub" | "both";

export interface ProcessingProfile {
  id: string;
  project_id: string;
  name: string;
  mode: ProcessingMode;
  options_json: Record<string, unknown>;
  is_default: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileCreateInput {
  name: string;
  mode: ProcessingMode;
  options_json?: Record<string, unknown>;
  is_default?: boolean;
}

export interface ProfileChanges {
  name?: string;
  mode?: ProcessingMode;
  options_json?: Record<string, unknown>;
  is_default?: boolean;
  archived?: boolean;
}
