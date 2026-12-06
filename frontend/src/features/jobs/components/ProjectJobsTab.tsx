import { useState } from "react";
import { Ban, ChevronLeft, ChevronRight, ListChecks, Plus } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useOutletContext } from "react-router";

import { Button } from "@/components/ui/button";
import { PageReveal } from "@/components/ui/motion-primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { mediaService } from "@/services/media";
import {
  DASHBOARD_QUERY_KEYS,
  PROJECT_QUERY_KEYS,
  type ProjectWorkspaceOutletContext,
} from "@/features/projects";
import { isApiError } from "@/lib/api";
import { formatShortDateVi } from "@/lib/format";
import { jobsService, type JobStatus } from "@/services/jobs";
import { cn } from "@/lib/utils";
import { JOB_QUERY_KEYS, projectJobsQueryOptions } from "../queries/jobs.queries";
import { EnqueueJobDialog } from "./EnqueueJobDialog";

const STATUS_STYLE: Record<JobStatus, { label: string; className: string }> = {
  queued: {
    label: "Đang chờ",
    className:
      "border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] text-[var(--studio-cyan-ink)]",
  },
  running: {
    label: "Đang chạy",
    className: "border-[var(--studio-accent-border)] bg-accent text-accent-foreground",
  },
  completed: {
    label: "Hoàn tất",
    className:
      "border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] text-[var(--studio-ok-ink)]",
  },
  needs_review: {
    label: "Cần duyệt",
    className:
      "border-[var(--studio-warn-border)] bg-[var(--studio-warn-bg)] text-[var(--studio-warn-ink)]",
  },
  failed: {
    label: "Lỗi",
    className:
      "border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] text-[var(--studio-danger-ink)]",
  },
  cancelled: {
    label: "Đã huỷ",
    className: "border-border bg-muted text-muted-foreground",
  },
};

export function ProjectJobsTab() {
  const { project } = useOutletContext<ProjectWorkspaceOutletContext>();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<JobStatus | "">("");
  const [page, setPage] = useState(1);
  const [enqueueOpen, setEnqueueOpen] = useState(false);
  const [enqueueSession, setEnqueueSession] = useState(0);

  const jobsQuery = useQuery(
    projectJobsQueryOptions(project.id, {
      status: statusFilter,
      page,
      pageSize: 12,
    }),
  );

  const mediaLookupQuery = useQuery({
    queryKey: ["media", project.id, "lookup"],
    queryFn: ({ signal }) =>
      mediaService.list(project.id, { query: "", page: 1, pageSize: 100 }, { signal }),
  });

  const cancelMutation = useMutation({
    mutationFn: (jobId: string) => jobsService.cancel(jobId),
    onSuccess: async (cancelled) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: JOB_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ["media", project.id] }),
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.detail(project.id) }),
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.lists() }),
        queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
      ]);
      pushToast({
        tone: "info",
        title: `Đã huỷ Job #${cancelled.id}`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Không thể huỷ job",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const mediaMap = new Map((mediaLookupQuery.data?.items ?? []).map((item) => [item.id, item]));
  const mediaList = mediaLookupQuery.data?.items ?? [];
  const jobs = jobsQuery.data?.items ?? [];
  const totalPages = jobsQuery.data?.total_pages ?? 0;

  return (
    <PageReveal className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo trạng thái job"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as JobStatus | "");
              setPage(1);
            }}
            className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="queued">Đang chờ</option>
            <option value="running">Đang chạy</option>
            <option value="completed">Hoàn tất</option>
            <option value="needs_review">Cần duyệt</option>
            <option value="failed">Lỗi</option>
            <option value="cancelled">Đã huỷ</option>
          </select>
          <span className="text-xs text-muted-foreground tabular-nums">
            {jobsQuery.data?.total ?? 0} job
          </span>
        </div>

        <Button
          type="button"
          size="sm"
          disabled={Boolean(project.archived_at) || mediaList.length === 0}
          onClick={() => {
            setEnqueueSession((s) => s + 1);
            setEnqueueOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="size-3.5" />
          Tạo job mới
        </Button>
      </div>

      {jobsQuery.isPending && (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      )}

      {jobsQuery.isSuccess && jobs.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <ListChecks className="size-7 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium text-foreground">Chưa có job nào trong hàng đợi</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Thêm video ở tab Media và chọn profile xử lý để tạo job mới.
          </p>
        </div>
      )}

      {jobsQuery.isSuccess && jobs.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--studio-surface-inset)] text-xs font-semibold text-muted-foreground">
                <th className="px-3.5 py-2.5">Job</th>
                <th className="px-3.5 py-2.5">Video nguồn</th>
                <th className="px-3.5 py-2.5">Chế độ</th>
                <th className="px-3.5 py-2.5">Phần cứng</th>
                <th className="px-3.5 py-2.5">Trạng thái</th>
                <th className="px-3.5 py-2.5">Tạo lúc</th>
                <th className="px-3.5 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {jobs.map((job) => {
                const badge = STATUS_STYLE[job.status];
                const mediaItem = mediaMap.get(job.media_id);
                const canCancel = job.status === "queued" || job.status === "running";
                return (
                  <tr
                    key={job.id}
                    className="transition-colors hover:bg-[var(--studio-surface-hover)]"
                  >
                    <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-foreground tabular-nums">
                      #{job.id}
                    </td>
                    <td className="max-w-sm truncate px-3.5 py-2.5 font-medium text-foreground">
                      {mediaItem?.name ?? `Media #${job.media_id}`}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-xs text-muted-foreground">
                      {job.mode}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-xs text-muted-foreground">
                      {job.profile}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
                          badge.className,
                        )}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-muted-foreground tabular-nums">
                      {formatShortDateVi(job.created_at)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      {canCancel ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate(job.id)}
                          className="gap-1 text-[var(--studio-danger-ink)]"
                        >
                          <Ban className="size-3.5" />
                          Huỷ
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground tabular-nums">
          <span>
            Trang {page} / {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <EnqueueJobDialog
        open={enqueueOpen}
        formKey={`jobs-enqueue-${enqueueSession}`}
        projectId={project.id}
        mediaItems={mediaList}
        onClose={() => setEnqueueOpen(false)}
      />
    </PageReveal>
  );
}
