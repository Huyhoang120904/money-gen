import { useState } from "react";
import {
  Activity,
  Archive,
  ArrowUpRight,
  CircleAlert,
  Clock,
  Film,
  Layers,
  ListChecks,
  Play,
  Plus,
  Star,
  Users,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router";

import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { EnqueueJobDialog } from "@/features/jobs";
import { projectMediaQueryOptions } from "@/features/media";
import { MediaDialog } from "@/features/media/components/MediaDialog";
import { isApiError } from "@/lib/api";
import { formatDurationMs, formatShortDateVi } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  ProjectActivityAction,
  ProjectActivityItem,
  ProjectActivityKind,
  ProjectDashboardSummary,
} from "@/services/dashboard";
import type { JobStatus } from "@/services/jobs";
import { mediaService, type MediaCreateInput } from "@/services/media";
import type { ProcessingMode } from "@/services/profiles";
import type { Project } from "@/services/projects";
import { useProjectDashboardSummary } from "../hooks";
import { DASHBOARD_QUERY_KEYS, PROJECT_QUERY_KEYS } from "../queries";
import type { ProjectWorkspaceOutletContext } from "../types";

export interface ProjectDashboardViewProps {
  project: Project;
  summary: ProjectDashboardSummary | null | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onOpenAddMedia: () => void;
  onOpenEnqueueJob: () => void;
}

const JOB_STATUS_META: Record<JobStatus, { label: string; className: string }> = {
  queued: {
    label: "Đang chờ",
    className:
      "border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] text-[var(--studio-cyan-ink)]",
  },
  running: {
    label: "Đang chạy",
    className: "border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]",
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

const MODE_LABELS: Record<ProcessingMode, string> = {
  sub: "Chỉ phụ đề (SRT)",
  dub: "Chỉ lồng tiếng (MP4)",
  both: "Phụ đề + Lồng tiếng",
};

const ACTIVITY_ACTION_LABELS: Record<ProjectActivityAction, string> = {
  added: "Đã thêm",
  updated: "Đã cập nhật",
  queued: "Đang chờ",
  running: "Đang chạy",
  completed: "Hoàn tất",
  needs_review: "Cần duyệt",
  failed: "Lỗi",
  cancelled: "Đã huỷ",
  archived: "Đã lưu trữ",
};

function renderActivityIcon(kind: ProjectActivityKind) {
  switch (kind) {
    case "job":
      return <ListChecks className="size-4 text-[var(--studio-cyan-ink)]" aria-hidden="true" />;
    case "media":
      return <Film className="size-4 text-[var(--studio-cyan-ink)]" aria-hidden="true" />;
    case "profile":
      return <Layers className="size-4 text-[var(--studio-accent-text)]" aria-hidden="true" />;
    case "speaker":
      return <Users className="size-4 text-[var(--studio-accent-text)]" aria-hidden="true" />;
  }
}

function resolveActivityHref(item: ProjectActivityItem): string {
  if (item.kind === "job") {
    return "jobs";
  }
  if ((item.kind === "media" || item.kind === "speaker") && item.media_id) {
    return `media/${encodeURIComponent(item.media_id)}/speakers`;
  }
  if (item.kind === "profile") {
    return "profiles";
  }
  return "media";
}

function getActionBadgeClass(action: ProjectActivityAction): string {
  if (action in JOB_STATUS_META) {
    return JOB_STATUS_META[action as JobStatus].className;
  }
  if (action === "archived") {
    return "border-border bg-muted text-muted-foreground";
  }
  return "border-border bg-[var(--studio-surface-inset)] text-muted-foreground";
}

export function ProjectDashboardView({
  project,
  summary,
  isPending,
  isError,
  error,
  onRetry,
  onOpenAddMedia,
  onOpenEnqueueJob,
}: ProjectDashboardViewProps) {
  const isArchived = Boolean(project.archived_at);

  if (isPending && !summary) {
    return (
      <section aria-label="Tổng quan project" aria-busy="true" className="space-y-6">
        <Skeleton className="h-14 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="space-y-3 bg-card p-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </section>
    );
  }

  if (isError && !summary) {
    const errorMessage = isApiError(error)
      ? error.message
      : "Không thể kết nối tới backend để tải tổng quan project.";

    return (
      <section aria-label="Tổng quan project" className="space-y-4">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--studio-danger-border)] bg-card px-5 py-4"
        >
          <div className="flex min-w-0 items-start gap-3">
            <CircleAlert
              className="mt-0.5 size-5 shrink-0 text-[var(--studio-danger-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                Không tải được tổng quan project
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">{errorMessage}</p>
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        </div>
      </section>
    );
  }

  if (!summary) {
    return null;
  }

  const {
    counts,
    default_profile: defaultProfile,
    recent_media: recentMedia,
    recent_activity: recentActivity,
  } = summary;
  const mediaCount = counts.media_count ?? project.media_count;
  const hasAnyMedia = mediaCount > 0 || recentMedia.length > 0;
  const canEnqueueJob = !isArchived && hasAnyMedia;
  const latestMedia = recentMedia[0];
  const isEmptyProject = counts.media_count === 0 && counts.jobs_total === 0;
  const defaultVoiceId =
    typeof defaultProfile?.options_json?.default_voice_id === "string"
      ? defaultProfile.options_json.default_voice_id
      : null;

  const jobStatuses: Array<{ key: JobStatus; count: number }> = [
    { key: "queued", count: counts.jobs_queued },
    { key: "running", count: counts.jobs_running },
    { key: "completed", count: counts.jobs_completed },
    { key: "needs_review", count: counts.jobs_needs_review },
    { key: "failed", count: counts.jobs_failed },
    { key: "cancelled", count: counts.jobs_cancelled },
  ];

  return (
    <section aria-label="Tổng quan project" className="space-y-6">
      {isArchived && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-[var(--studio-surface-inset)] px-4 py-3 text-xs text-muted-foreground">
          <Archive className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Project đang ở chế độ lưu trữ (chỉ đọc). Mở lại project ở tiêu đề phía trên để thêm
            video hoặc tạo job mới.
          </span>
        </div>
      )}

      {/* Quick Actions Bar */}
      <div
        aria-label="Thao tác nhanh"
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Thao tác nhanh</h2>
          {!hasAnyMedia && (
            <span className="text-xs text-muted-foreground">
              Thêm ít nhất 1 video để tạo job và gán giọng người nói.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={isArchived}
            onClick={onOpenAddMedia}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Thêm video
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canEnqueueJob}
            onClick={onOpenEnqueueJob}
            className="gap-1.5"
          >
            <Play className="size-3.5" />
            Tạo job mới
          </Button>

          <Link
            to="media"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <Film className="size-3.5" />
            Quản lý Media
          </Link>

          <Link
            to="profiles"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <Layers className="size-3.5" />
            Cấu hình Profiles
          </Link>

          <Link
            to="jobs"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <ListChecks className="size-3.5" />
            Hàng đợi Jobs
          </Link>

          {latestMedia ? (
            <Link
              to={`media/${encodeURIComponent(latestMedia.id)}/speakers`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Users className="size-3.5" />
              Gán giọng người nói
            </Link>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              title="Thêm video trước để gán giọng người nói"
              className="gap-1.5"
            >
              <Users className="size-3.5" />
              Gán giọng người nói
            </Button>
          )}
        </div>
      </div>

      {/* New Project Onboarding Empty State */}
      {isEmptyProject && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-border bg-card p-5">
          <div className="min-w-0 space-y-1">
            <h2 className="text-sm font-semibold text-foreground">
              Project đã sẵn sàng để bắt đầu
            </h2>
            <p className="max-w-2xl text-xs text-muted-foreground">
              Thêm video nguồn đầu tiên từ thư mục input hoặc nhập thông tin thủ công, sau đó kiểm
              tra profile xử lý để xếp hàng job phụ đề và lồng tiếng.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={isArchived}
              onClick={onOpenAddMedia}
              className="gap-1.5"
            >
              <Plus className="size-4" />
              Thêm video đầu tiên
            </Button>
            <Link
              to="profiles"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Layers className="size-3.5" />
              Thiết lập Profile
            </Link>
          </div>
        </div>
      )}

      {/* Summary Breakdown Grid (non-nested hairline cells) */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-3">
        {/* 1. Media & Speakers */}
        <div className="flex flex-col justify-between gap-4 bg-card p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Media &amp; Người nói</h2>
              <Film className="size-4 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <strong className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {counts.media_count}
              </strong>
              <span className="text-xs text-muted-foreground">video nguồn</span>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-foreground tabular-nums">
                <Clock className="size-3.5 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
                {formatDurationMs(counts.total_duration_ms)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5 text-[var(--studio-accent-text)]" aria-hidden="true" />
                <strong className="font-mono font-medium text-foreground">
                  {counts.speakers_count}
                </strong>{" "}
                người nói
              </span>
              <span>
                <strong className="font-mono font-medium text-[var(--studio-ok-ink)]">
                  {counts.speakers_with_voice_count}/{counts.speakers_count}
                </strong>{" "}
                đã gán giọng
              </span>
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <Link
              to="media"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--studio-accent-text)] hover:underline"
            >
              Mở danh sách Media
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* 2. Profiles */}
        <div className="flex flex-col justify-between gap-4 bg-card p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Profiles xử lý</h2>
              <Layers className="size-4 text-[var(--studio-accent-text)]" aria-hidden="true" />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
              <strong className="font-mono text-2xl font-semibold tracking-tight text-foreground">
                {counts.profiles_active_count}
              </strong>
              <span className="text-xs text-muted-foreground">đang dùng</span>
              <span className="font-mono text-xs text-muted-foreground">
                · {counts.profiles_archived_count} lưu trữ
              </span>
            </div>

            {defaultProfile ? (
              <div className="rounded-lg bg-[var(--studio-surface-inset)] px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                    <Star
                      className="size-3.5 shrink-0 fill-current text-[var(--studio-ok-ink)]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{defaultProfile.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[var(--studio-cyan-ink)] uppercase">
                    {defaultProfile.mode}
                  </span>
                </div>
                <p className="mt-1 truncate text-muted-foreground">
                  {MODE_LABELS[defaultProfile.mode]}
                  {defaultVoiceId ? ` · Giọng: ${defaultVoiceId}` : ""}
                </p>
              </div>
            ) : (
              <p className="rounded-lg bg-[var(--studio-surface-inset)] px-3 py-2 text-xs text-muted-foreground">
                Chưa đặt profile mặc định cho project này.
              </p>
            )}
          </div>

          <div className="border-t border-border pt-3">
            <Link
              to="profiles"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--studio-accent-text)] hover:underline"
            >
              Cấu hình Profiles
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* 3. Job Status Distribution */}
        <div className="flex flex-col justify-between gap-4 bg-card p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Phân bổ trạng thái Jobs</h2>
              <ListChecks className="size-4 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
              <strong className="font-mono text-2xl font-semibold tracking-tight text-foreground">
                {counts.jobs_total}
              </strong>
              <span className="text-xs text-muted-foreground">job tổng</span>
              <span className="font-mono text-xs text-[var(--studio-cyan-ink)]">
                · {counts.jobs_active} đang mở
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
              {jobStatuses.map(({ key, count }) => {
                const meta = JOB_STATUS_META[key];
                return (
                  <span
                    key={key}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium",
                      meta.className,
                    )}
                  >
                    <span className="font-mono">{count}</span>
                    <span>{meta.label}</span>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <Link
              to="jobs"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--studio-accent-text)] hover:underline"
            >
              Xem hàng đợi Jobs
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Two-Column Operational Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        {/* Left: Recent Activity */}
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--studio-surface-inset)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">Hoạt động gần đây</h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {recentActivity.length} sự kiện
            </span>
          </div>

          {recentActivity.length === 0 ? (
            <p className="px-4 py-6 text-xs text-muted-foreground">
              Chưa có hoạt động nào được ghi nhận trong project này.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recentActivity.map((item) => {
                const targetHref = resolveActivityHref(item);
                const actionLabel = ACTIVITY_ACTION_LABELS[item.action] ?? item.action;
                return (
                  <li key={item.id}>
                    <Link
                      to={targetHref}
                      className="flex items-start justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-[var(--studio-surface-hover)]"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 shrink-0">{renderActivityIcon(item.kind)}</span>
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-medium text-foreground">{item.title}</p>
                          {item.subtitle && (
                            <p className="truncate font-mono text-muted-foreground">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                            getActionBadgeClass(item.action),
                          )}
                        >
                          {actionLabel}
                        </span>
                        <span className="font-mono text-muted-foreground tabular-nums">
                          {formatShortDateVi(item.occurred_at)}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Recent Media */}
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--studio-surface-inset)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Film className="size-4 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">Video gần đây</h2>
            </div>
            <Link
              to="media"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--studio-accent-text)] hover:underline"
            >
              Xem tất cả media
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentMedia.length === 0 ? (
            <p className="px-4 py-6 text-xs text-muted-foreground">
              Chưa có video nào trong project. Nhấn &ldquo;Thêm video&rdquo; để bắt đầu.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recentMedia.map((media) => {
                const jobMeta =
                  media.latest_job_status &&
                  Object.prototype.hasOwnProperty.call(JOB_STATUS_META, media.latest_job_status)
                    ? JOB_STATUS_META[media.latest_job_status as JobStatus]
                    : null;
                return (
                  <li
                    key={media.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-[var(--studio-surface-hover)]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-foreground">{media.name}</span>
                        {jobMeta && (
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                              jobMeta.className,
                            )}
                          >
                            #{media.latest_job_id} · {jobMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground tabular-nums">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="size-3" aria-hidden="true" />
                          {formatDurationMs(media.duration_ms)}
                        </span>
                        <span>{formatShortDateVi(media.updated_at)}</span>
                      </div>
                    </div>

                    <Link
                      to={`media/${encodeURIComponent(media.id)}/speakers`}
                      className={cn(
                        buttonVariants({ variant: "ghost", size: "xs" }),
                        "shrink-0 gap-1",
                      )}
                    >
                      <Users className="size-3.5" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{media.speakers_count}</span>
                      <span>người nói</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

export function ProjectDashboardTab() {
  const { project } = useOutletContext<ProjectWorkspaceOutletContext>();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const summaryQuery = useProjectDashboardSummary(project.id);

  const [mediaDialogOpen, setMediaDialogOpen] = useState(false);
  const [mediaSession, setMediaSession] = useState(0);
  const [enqueueOpen, setEnqueueOpen] = useState(false);
  const [enqueueSession, setEnqueueSession] = useState(0);

  const mediaLookupQuery = useQuery({
    ...projectMediaQueryOptions(project.id, { query: "", page: 1, pageSize: 100 }),
    enabled: enqueueOpen,
  });

  const createMediaMutation = useMutation({
    mutationFn: (payload: MediaCreateInput) => mediaService.create(project.id, payload),
    onSuccess: async (created) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["media", project.id] }),
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.detail(project.id) }),
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.lists() }),
        queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
      ]);
      setMediaDialogOpen(false);
      pushToast({ tone: "success", title: "Đã thêm media", description: created.name });
    },
  });

  const recentMedia = summaryQuery.data?.recent_media ?? [];
  const lookupMedia = mediaLookupQuery.data?.items;
  const enqueueMediaItems = lookupMedia && lookupMedia.length > 0 ? lookupMedia : recentMedia;

  return (
    <>
      <ProjectDashboardView
        project={project}
        summary={summaryQuery.data}
        isPending={summaryQuery.isPending}
        isError={summaryQuery.isError}
        error={summaryQuery.error}
        onRetry={() => void summaryQuery.refetch()}
        onOpenAddMedia={() => {
          createMediaMutation.reset();
          setMediaSession((s) => s + 1);
          setMediaDialogOpen(true);
        }}
        onOpenEnqueueJob={() => {
          setEnqueueSession((s) => s + 1);
          setEnqueueOpen(true);
        }}
      />

      <MediaDialog
        open={mediaDialogOpen}
        formKey={`project-dashboard-media-${mediaSession}`}
        busy={createMediaMutation.isPending}
        error={createMediaMutation.error}
        onClose={() => {
          setMediaDialogOpen(false);
          createMediaMutation.reset();
        }}
        onCreate={(payload) => createMediaMutation.mutate(payload)}
        onUpdate={() => {}}
      />

      <EnqueueJobDialog
        open={enqueueOpen}
        formKey={`project-dashboard-enqueue-${enqueueSession}`}
        projectId={project.id}
        mediaItems={enqueueMediaItems}
        onClose={() => setEnqueueOpen(false)}
      />
    </>
  );
}

export default ProjectDashboardTab;
