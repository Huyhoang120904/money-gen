import {
  Activity,
  ArrowUpRight,
  CircleAlert,
  Clock,
  Film,
  FolderKanban,
  ListChecks,
  Plus,
  RefreshCw,
  Server,
  Settings2,
  Users,
} from "lucide-react";
import { Link } from "react-router";

import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealthStatus } from "@/features/health/hooks";
import { isApiError, resolveApiBaseUrl } from "@/lib/api";
import { formatDurationMs, formatShortDateVi } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { GlobalDashboardSummary } from "@/services/dashboard";
import type { HealthResponse } from "@/services/health";
import type { JobStatus } from "@/services/jobs";
import { useGlobalDashboardSummary } from "../hooks";

export interface GlobalOverviewStripViewProps {
  summary: GlobalDashboardSummary | null | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  health: HealthResponse | null;
  healthLoading: boolean;
  isBackendUp: boolean;
  isDbConnected: boolean;
  onRetrySummary: () => void;
  onRefreshHealth: () => void;
  onCreateProject: () => void;
  onFilterArchived: (archived: boolean) => void;
}

export interface GlobalOverviewStripProps {
  onCreateProject: () => void;
  onFilterArchived: (archived: boolean) => void;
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

function getHealthPresentation(isBackendUp: boolean, isDbConnected: boolean) {
  if (isBackendUp && isDbConnected) {
    return {
      label: "PostgreSQL Sẵn sàng",
      dotClass: "bg-[var(--studio-ok-dot)]",
      textClass: "text-[var(--studio-ok-ink)]",
    };
  }
  if (isBackendUp) {
    return {
      label: "DB Mất kết nối",
      dotClass: "bg-[var(--studio-warn-ink)]",
      textClass: "text-[var(--studio-warn-ink)]",
    };
  }
  return {
    label: "API Ngoại tuyến",
    dotClass: "bg-[var(--studio-danger-ink)]",
    textClass: "text-[var(--studio-danger-ink)]",
  };
}

function getSchedulerLabel(health: HealthResponse | null): string {
  if (!health?.scheduler) return "Scheduler: chưa kết nối";
  if (health.scheduler === "running") return "Scheduler: đang chạy";
  if (health.scheduler === "stopped") return "Scheduler: tạm dừng";
  if (health.scheduler === "disabled") return "Scheduler: tắt";
  return `Scheduler: ${health.scheduler}`;
}

export function GlobalOverviewStripView({
  summary,
  isPending,
  isError,
  error,
  health,
  healthLoading,
  isBackendUp,
  isDbConnected,
  onRetrySummary,
  onRefreshHealth,
  onCreateProject,
  onFilterArchived,
}: GlobalOverviewStripViewProps) {
  const apiBaseUrl = resolveApiBaseUrl();
  const healthMeta = getHealthPresentation(isBackendUp, isDbConnected);

  if (isPending && !summary) {
    return (
      <section aria-label="Tổng quan toàn studio" aria-busy="true" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="space-y-2 bg-card p-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-4 w-36" />
            </div>
          ))}
        </div>
        <Skeleton className="h-11 w-full rounded-xl" />
      </section>
    );
  }

  if (isError && !summary) {
    const errorMessage = isApiError(error)
      ? error.message
      : "Không thể kết nối tới backend để tải số liệu tổng hợp.";

    return (
      <section aria-label="Tổng quan toàn studio" className="space-y-3">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--studio-danger-border)] bg-card px-4 py-3.5"
        >
          <div className="flex min-w-0 items-start gap-3">
            <CircleAlert
              className="mt-0.5 size-5 shrink-0 text-[var(--studio-danger-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">
                Không tải được thống kê toàn studio
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">{errorMessage}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onRetrySummary}>
              Thử lại
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn("size-2 shrink-0 rounded-full", healthMeta.dotClass)}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("text-xs font-semibold", healthMeta.textClass)}>
                  {healthMeta.label}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {getSchedulerLabel(health)}
                </span>
              </div>
              <p className="truncate font-mono text-xs text-muted-foreground">{apiBaseUrl}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={healthLoading}
              onClick={onRefreshHealth}
              className="gap-1.5"
            >
              <RefreshCw className={cn("size-3.5", healthLoading && "animate-spin")} />
              Làm mới
            </Button>
            <Link
              to="/settings"
              className={cn(buttonVariants({ variant: "ghost", size: "xs" }), "gap-1")}
            >
              <Settings2 className="size-3.5" />
              Cài đặt
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (!summary) {
    return null;
  }

  const recentJobs = summary.recent_jobs.slice(0, 5);
  const isEmptyStudio = summary.projects.total === 0;

  return (
    <section aria-label="Tổng quan toàn studio" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Tổng quan toàn studio</h2>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {summary.profiles.active}/{summary.profiles.total} profile đang bật
        </span>
      </div>

      {/* Unified 4-Column Telemetry Strip */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Projects */}
        <div className="flex flex-col justify-between gap-1.5 bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Dự án</span>
            <FolderKanban
              className="size-3.5 text-[var(--studio-accent-text)]"
              aria-hidden="true"
            />
          </div>
          <div className="flex items-baseline gap-2">
            <strong className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.projects.total}
            </strong>
            <span className="text-xs text-muted-foreground">project</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
            <button
              type="button"
              onClick={() => onFilterArchived(false)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] px-2 py-0.5 font-medium text-[var(--studio-ok-ink)] transition-opacity hover:opacity-85"
            >
              {summary.projects.active} hoạt động
            </button>
            <button
              type="button"
              onClick={() => onFilterArchived(true)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-[var(--studio-surface-inset)] px-2 py-0.5 font-medium text-muted-foreground transition-colors hover:border-[var(--studio-border-strong)] hover:text-foreground"
            >
              {summary.projects.archived} lưu trữ
            </button>
          </div>
        </div>

        {/* 2. Source Media & Speakers */}
        <div className="flex flex-col justify-between gap-1.5 bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Video nguồn</span>
            <Film className="size-3.5 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <strong className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
              {summary.media.total}
            </strong>
            <span className="text-xs text-muted-foreground">video</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
              <span className="font-mono text-foreground">
                {formatDurationMs(summary.media.total_duration_ms)}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden="true" />
              <span className="font-mono text-foreground">{summary.speakers.total}</span> người nói
            </span>
          </div>
        </div>

        {/* 3. Job Queue & Status Breakdown */}
        <div className="flex flex-col justify-between gap-1.5 bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Hàng đợi xử lý</span>
            <ListChecks className="size-3.5 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-baseline gap-2">
            <strong className="font-mono text-xl font-semibold tracking-tight text-[var(--studio-cyan-ink)] tabular-nums">
              {summary.jobs.active}
            </strong>
            <span className="text-xs text-muted-foreground tabular-nums">
              đang mở ({summary.jobs.queued} chờ · {summary.jobs.running} chạy)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
            <span className="inline-flex items-center rounded-full border border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] px-2 py-0.5 text-[var(--studio-ok-ink)]">
              {summary.jobs.completed} xong
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--studio-warn-border)] bg-[var(--studio-warn-bg)] px-2 py-0.5 text-[var(--studio-warn-ink)]">
              {summary.jobs.needs_review} duyệt
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-2 py-0.5 text-[var(--studio-danger-ink)]">
              {summary.jobs.failed} lỗi
            </span>
          </div>
        </div>

        {/* 4. System Health */}
        <div className="flex flex-col justify-between gap-1.5 bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Sức khoẻ hệ thống</span>
            <Server className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span
                className={cn("size-2 shrink-0 rounded-full", healthMeta.dotClass)}
                aria-hidden="true"
              />
              <strong className={cn("truncate text-sm font-semibold", healthMeta.textClass)}>
                {healthMeta.label}
              </strong>
            </div>
            <p className="truncate font-mono text-xs text-muted-foreground" title={apiBaseUrl}>
              {apiBaseUrl}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              {getSchedulerLabel(health)}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={healthLoading}
                onClick={onRefreshHealth}
                className="gap-1"
              >
                <RefreshCw className={cn("size-3", healthLoading && "animate-spin")} />
                Làm mới
              </Button>
              <Link
                to="/settings"
                className={cn(buttonVariants({ variant: "ghost", size: "xs" }), "gap-1")}
              >
                Cài đặt
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Empty Studio Onboarding Action Strip */}
      {isEmptyStudio && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-card px-3.5 py-2.5">
          <p className="text-xs text-muted-foreground">
            Chưa có project nào trong studio. Bắt đầu bằng cách tạo project hoặc cấu hình thư mục
            nguồn/đích.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={onCreateProject} className="gap-1.5">
              <Plus className="size-3.5" />
              Tạo project
            </Button>
            <Link
              to="/settings"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
            >
              <Settings2 className="size-3.5" />
              Cấu hình thư mục
            </Link>
          </div>
        </div>
      )}

      {/* Compact Recent Jobs Rail */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--studio-surface-inset)] px-3.5 py-2">
          <div className="flex items-center gap-2">
            <Activity className="size-3.5 text-[var(--studio-cyan-ink)]" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground">Job xử lý gần đây</span>
          </div>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {summary.jobs.total} tổng · {recentJobs.length} gần nhất
          </span>
        </div>

        {recentJobs.length === 0 ? (
          <p className="px-3.5 py-2 text-xs text-muted-foreground">
            Chưa có job xử lý nào gần đây trên toàn studio.
          </p>
        ) : (
          <ul className="max-h-36 divide-y divide-border overflow-y-auto">
            {recentJobs.map((job) => {
              const statusMeta = JOB_STATUS_META[job.status];
              const projectHref = `/projects/${encodeURIComponent(job.project_id)}/jobs`;
              return (
                <li
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-1.5 text-xs transition-colors hover:bg-[var(--studio-surface-hover)]"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      #{job.id}
                    </span>
                    <span className="max-w-64 truncate font-medium text-foreground">
                      {job.media_name ?? `Media #${job.media_id}`}
                    </span>
                    {job.media_deleted && (
                      <span className="rounded border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                        Đã xoá media
                      </span>
                    )}
                    <Link
                      to={projectHref}
                      className="inline-flex items-center gap-1 truncate font-medium text-[var(--studio-accent-text)] hover:underline"
                    >
                      <span className="truncate">
                        {job.project_name ?? `Project #${job.project_id}`}
                      </span>
                      <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <span className="rounded border border-border bg-[var(--studio-surface-inset)] px-2 py-0.5 font-mono text-xs text-muted-foreground">
                      {job.mode} · {job.profile}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
                        statusMeta.className,
                      )}
                    >
                      {statusMeta.label}
                    </span>
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {formatShortDateVi(job.updated_at)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export function GlobalOverviewStrip({
  onCreateProject,
  onFilterArchived,
}: GlobalOverviewStripProps) {
  const summaryQuery = useGlobalDashboardSummary();
  const { health, isLoading, isBackendUp, isDbConnected, refresh } = useHealthStatus();

  return (
    <GlobalOverviewStripView
      summary={summaryQuery.data}
      isPending={summaryQuery.isPending}
      isError={summaryQuery.isError}
      error={summaryQuery.error}
      health={health}
      healthLoading={isLoading}
      isBackendUp={isBackendUp}
      isDbConnected={isDbConnected}
      onRetrySummary={() => void summaryQuery.refetch()}
      onRefreshHealth={() => void refresh()}
      onCreateProject={onCreateProject}
      onFilterArchived={onFilterArchived}
    />
  );
}
