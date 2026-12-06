import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/components/ui/toast-context";
import { isApiError } from "@/lib/api";
import { profilesService } from "@/services/profiles";
import type { ProcessingMode } from "@/services/profiles";
import { projectsService } from "@/services/projects";
import type { Project, ProjectChanges, ProjectFilters } from "@/services/projects";
import type { CreateProjectWithStarterInput } from "../types";
import {
  DASHBOARD_QUERY_KEYS,
  PROJECT_QUERY_KEYS,
  projectDetailQueryOptions,
  projectsListQueryOptions,
} from "../queries";

const STARTER_PROFILE_LABELS: Record<ProcessingMode, string> = {
  both: "Mặc định · Sub + Dub",
  sub: "Mặc định · Chỉ phụ đề",
  dub: "Mặc định · Chỉ lồng tiếng",
};

interface CreateProjectOutcome {
  project: Project;
  starterProfileLabel: string | null;
  starterProfileFailed: boolean;
}

export function useProjectsList(filters: ProjectFilters) {
  return useQuery(projectsListQueryOptions(filters));
}

export function useProjectDetail(projectId: string) {
  return useQuery(projectDetailQueryOptions(projectId));
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  return useMutation({
    mutationFn: async (payload: CreateProjectWithStarterInput): Promise<CreateProjectOutcome> => {
      const project = await projectsService.create({
        name: payload.name,
        description: payload.description,
      });

      const starterMode = payload.starterProfileMode;
      if (!starterMode) {
        return { project, starterProfileLabel: null, starterProfileFailed: false };
      }

      const starterLabel = STARTER_PROFILE_LABELS[starterMode];
      try {
        await profilesService.create(project.id, {
          name: starterLabel,
          mode: starterMode,
          is_default: true,
          options_json: {},
        });
        return { project, starterProfileLabel: starterLabel, starterProfileFailed: false };
      } catch {
        return { project, starterProfileLabel: starterLabel, starterProfileFailed: true };
      }
    },
    onSuccess: async ({ project, starterProfileLabel, starterProfileFailed }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ["profiles"] }),
      ]);
      if (starterProfileFailed) {
        pushToast({
          tone: "info",
          title: "Đã tạo project mới (chưa tạo profile mặc định)",
          description: `${project.name} đã sẵn sàng; bạn có thể thêm profile trong tab Profiles xử lý.`,
        });
        return;
      }
      pushToast({
        tone: "success",
        title: "Đã tạo project mới",
        description: starterProfileLabel
          ? `${project.name} · kèm ${starterProfileLabel}`
          : project.name,
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Không thể tạo project",
        description: isApiError(error) ? error.message : "Vui lòng thử lại.",
      });
    },
  });
}

export function useUpdateProject(projectId?: string) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      changes,
      ifMatch,
    }: {
      id: string;
      changes: ProjectChanges;
      ifMatch?: string | null;
    }) => projectsService.update(id, changes, { ifMatch }),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.lists() }),
        queryClient.invalidateQueries({
          queryKey: PROJECT_QUERY_KEYS.detail(projectId ?? updated.id),
        }),
        queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
      ]);
      pushToast({
        tone: "success",
        title: "Đã cập nhật project",
        description: updated.name,
      });
    },
    onError: async (error) => {
      if (isApiError(error) && error.code === "REVISION_CONFLICT" && projectId) {
        await queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.detail(projectId) });
      }
      pushToast({
        tone: "error",
        title: "Cập nhật project thất bại",
        description: isApiError(error) ? error.message : "Vui lòng thử lại.",
      });
    },
  });
}
