import type { ProcessingMode } from "@/services/profiles";
import type { Project, ProjectInput } from "@/services/projects";

export interface ProjectWorkspaceOutletContext {
  project: Project;
}

export interface CreateProjectWithStarterInput extends ProjectInput {
  starterProfileMode?: ProcessingMode | null;
}
