export interface Project {
  id: string;
  name: string;
  description: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  media_count: number;
  active_jobs_count: number;
  profiles_count: number;
  completed_jobs_count: number;
}

export interface ProjectPage {
  items: Project[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export interface ProjectInput {
  name: string;
  description: string | null;
}

export interface ProjectChanges {
  name?: string;
  description?: string | null;
  archived?: boolean;
}

export interface ProjectFilters {
  archived: boolean;
  query: string;
  page: number;
  pageSize: number;
}

export interface ProjectWithEtag {
  project: Project;
  etag: string | null;
}
