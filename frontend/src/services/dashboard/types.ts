import type { HardwareProfile, JobStatus } from "@/services/jobs";
import type { MediaItem } from "@/services/media";
import type { ProcessingMode, ProcessingProfile } from "@/services/profiles";
import type { Project } from "@/services/projects";

export interface GlobalProjectsCounts {
  active: number;
  archived: number;
  total: number;
}

export interface GlobalMediaCounts {
  total: number;
  total_duration_ms: number;
}

export interface GlobalProfilesCounts {
  active: number;
  total: number;
}

export interface GlobalSpeakersCounts {
  total: number;
}

export interface GlobalJobsCounts {
  total: number;
  queued: number;
  running: number;
  active: number;
  completed: number;
  needs_review: number;
  failed: number;
  cancelled: number;
}

export interface GlobalRecentJobItem {
  id: string;
  project_id: string;
  project_name: string | null;
  media_id: string;
  media_name: string | null;
  media_deleted: boolean;
  mode: ProcessingMode;
  status: JobStatus;
  profile: HardwareProfile;
  created_at: string;
  updated_at: string;
}

export interface GlobalDashboardSummary {
  projects: GlobalProjectsCounts;
  media: GlobalMediaCounts;
  profiles: GlobalProfilesCounts;
  speakers: GlobalSpeakersCounts;
  jobs: GlobalJobsCounts;
  recent_jobs: GlobalRecentJobItem[];
}

export interface ProjectDashboardCounts {
  media_count: number;
  total_duration_ms: number;
  speakers_count: number;
  speakers_with_voice_count: number;
  profiles_active_count: number;
  profiles_archived_count: number;
  jobs_total: number;
  jobs_queued: number;
  jobs_running: number;
  jobs_active: number;
  jobs_completed: number;
  jobs_needs_review: number;
  jobs_failed: number;
  jobs_cancelled: number;
}

export interface ProjectRecentJobItem {
  id: string;
  project_id: string;
  media_id: string;
  media_name: string | null;
  media_deleted: boolean;
  processing_profile_id: string;
  processing_profile_name: string | null;
  mode: ProcessingMode;
  status: JobStatus;
  profile: HardwareProfile;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export type ProjectActivityKind = "media" | "job" | "profile" | "speaker";

export type ProjectActivityAction =
  | "added"
  | "updated"
  | "queued"
  | "running"
  | "completed"
  | "needs_review"
  | "failed"
  | "cancelled"
  | "archived";

export interface ProjectActivityItem {
  id: string;
  kind: ProjectActivityKind;
  action: ProjectActivityAction;
  title: string;
  subtitle: string | null;
  status: string | null;
  entity_id: string;
  media_id: string | null;
  occurred_at: string;
}

export interface ProjectDashboardSummary {
  project: Project;
  counts: ProjectDashboardCounts;
  default_profile: ProcessingProfile | null;
  recent_media: MediaItem[];
  recent_jobs: ProjectRecentJobItem[];
  recent_activity: ProjectActivityItem[];
}
