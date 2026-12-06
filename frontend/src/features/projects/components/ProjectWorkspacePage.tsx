import { useState } from "react";
import {
  Archive,
  ArrowLeft,
  CircleAlert,
  Film,
  Layers,
  LayoutDashboard,
  ListChecks,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useParams } from "react-router";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";

import { useStudioBreadcrumbs } from "@/components/layout/studio-breadcrumbs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError } from "@/lib/api";
import { STUDIO_SPRING } from "@/lib/motion";
import type { ProjectInput } from "@/services/projects";
import { cn } from "@/lib/utils";
import { useProjectDetail, useUpdateProject } from "../hooks";
import type { ProjectWorkspaceOutletContext } from "../types";
import { ProjectDialog } from "./ProjectDialog";

export function ProjectWorkspacePage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const location = useLocation();
  const detailQuery = useProjectDetail(projectId);
  const updateProject = useUpdateProject(projectId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerSession, setDrawerSession] = useState(0);

  useStudioBreadcrumbs(
    detailQuery.data?.project
      ? [{ label: detailQuery.data.project.name }]
      : detailQuery.isError
        ? [{ label: "Lỗi project" }]
        : [{ label: "Đang tải project…" }],
  );

  if (detailQuery.isPending) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-4 w-32" />
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
          <div className="space-y-1.5">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-3.5 w-80" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="mx-auto my-12 flex max-w-lg flex-col items-center rounded-2xl border border-[var(--studio-danger-border)] bg-card p-8 text-center">
        <CircleAlert className="size-8 text-[var(--studio-danger-ink)]" />
        <h1 className="mt-4 text-xl font-semibold text-foreground">Không mở được project</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isApiError(detailQuery.error)
            ? detailQuery.error.message
            : "Project không tồn tại hoặc backend tạm thời gián đoạn."}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Link to="/">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="size-4" />
              Về Tổng quan
            </Button>
          </Link>
          <Button onClick={() => void detailQuery.refetch()}>Thử lại</Button>
        </div>
      </div>
    );
  }

  const { project, etag } = detailQuery.data;
  const isArchived = Boolean(project.archived_at);

  async function handleSaveProject(value: ProjectInput) {
    await updateProject.mutateAsync({
      id: project.id,
      changes: value,
      ifMatch: etag,
    });
    setDialogOpen(false);
  }

  const activeTabValue = /\/profiles(?:\/|$)/.test(location.pathname)
    ? "profiles"
    : /\/jobs(?:\/|$)/.test(location.pathname)
      ? "jobs"
      : /\/media(?:\/|$)/.test(location.pathname)
        ? "media"
        : "overview";

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "relative z-10 inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium transition-colors",
      isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <>
      <div className="space-y-3">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
          <div className="min-w-0 flex-1 space-y-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Tất cả project
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {project.name}
              </h1>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                  isArchived
                    ? "border-border bg-muted text-muted-foreground"
                    : "border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] text-[var(--studio-ok-ink)]",
                )}
              >
                {isArchived ? "Đã lưu trữ" : "Đang hoạt động"}
              </span>
            </div>
            <p className="line-clamp-1 max-w-3xl text-xs text-muted-foreground">
              {project.description || "Chưa có mô tả cho không gian project này."}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                updateProject.reset();
                setDrawerSession((s) => s + 1);
                setDialogOpen(true);
              }}
              className="gap-1.5"
            >
              <Pencil className="size-3.5" />
              Chỉnh sửa
            </Button>
            <Button
              type="button"
              size="sm"
              variant={isArchived ? "default" : "outline"}
              disabled={updateProject.isPending}
              onClick={() =>
                updateProject.mutate({
                  id: project.id,
                  changes: { archived: !isArchived },
                  ifMatch: etag,
                })
              }
              className="gap-1.5"
            >
              {isArchived ? <RotateCcw className="size-3.5" /> : <Archive className="size-3.5" />}
              {isArchived ? "Mở lại project" : "Lưu trữ"}
            </Button>
          </div>
        </header>

        {/* Compact unified workspace telemetry strip (shown on Media/Profiles/Jobs sub-tabs; Overview renders rich dashboard grid) */}
        {activeTabValue !== "overview" && (
          <section
            aria-label="Tóm tắt tài nguyên project"
            className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0"
          >
            <div className="flex items-baseline justify-between gap-2 px-3.5 py-2">
              <span className="text-xs text-muted-foreground">Video nguồn</span>
              <strong className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {project.media_count}
              </strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 px-3.5 py-2">
              <span className="text-xs text-muted-foreground">Profiles xử lý</span>
              <strong className="font-mono text-sm font-semibold text-foreground tabular-nums">
                {project.profiles_count}
              </strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 px-3.5 py-2">
              <span className="text-xs text-muted-foreground">Job đang chờ / chạy</span>
              <strong className="font-mono text-sm font-semibold text-[var(--studio-cyan-ink)] tabular-nums">
                {project.active_jobs_count}
              </strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 px-3.5 py-2">
              <span className="text-xs text-muted-foreground">Hoàn tất</span>
              <strong className="font-mono text-sm font-semibold text-[var(--studio-ok-ink)] tabular-nums">
                {project.completed_jobs_count}
              </strong>
            </div>
          </section>
        )}

        {/* Workspace Navigation Tabs */}
        <div className="border-b border-border">
          <Highlight
            mode="parent"
            controlledItems
            value={activeTabValue}
            click={false}
            exitDelay={0}
            transition={STUDIO_SPRING}
            boundsOffset={{ top: 34, height: -34, left: 4, width: -8 }}
            className="rounded-full bg-primary"
          >
            <nav aria-label="Phân khu project" className="-mb-px flex flex-wrap gap-1">
              <HighlightItem value="overview" asChild>
                <NavLink to="." end className={tabClass}>
                  <LayoutDashboard className="size-4" />
                  <span>Tổng quan</span>
                </NavLink>
              </HighlightItem>
              <HighlightItem value="media" asChild>
                <NavLink to="media" className={tabClass}>
                  <Film className="size-4" />
                  <span>Media &amp; Nguồn</span>
                </NavLink>
              </HighlightItem>
              <HighlightItem value="profiles" asChild>
                <NavLink to="profiles" className={tabClass}>
                  <Layers className="size-4" />
                  <span>Profiles xử lý</span>
                </NavLink>
              </HighlightItem>
              <HighlightItem value="jobs" asChild>
                <NavLink to="jobs" className={tabClass}>
                  <ListChecks className="size-4" />
                  <span>Hàng đợi Jobs</span>
                </NavLink>
              </HighlightItem>
            </nav>
          </Highlight>
        </div>

        <Outlet context={{ project } satisfies ProjectWorkspaceOutletContext} />
      </div>

      <ProjectDialog
        open={dialogOpen}
        formKey={`${project.id}-${project.updated_at}-${drawerSession}`}
        project={project}
        busy={updateProject.isPending}
        error={updateProject.error}
        onClose={() => {
          setDialogOpen(false);
          updateProject.reset();
        }}
        onSubmit={(value) => void handleSaveProject(value)}
      />
    </>
  );
}
