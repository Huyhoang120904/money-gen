import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/components/ui/toast-context";
import { isApiError } from "@/lib/api";
import { projectsService } from "@/services/projects";
import type { ProjectChanges, ProjectFilters, ProjectInput } from "@/services/projects";
import {
  PROJECT_QUERY_KEYS,
  projectDetailQueryOptions,
  projectsListQueryOptions,
} from "../queries";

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
    mutationFn: (payload: ProjectInput) => projectsService.create(payload),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all });
      pushToast({
        tone: "success",
        title: "Đã tạo project mới",
        description: created.name,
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
