import { useState } from "react";
import {
  Archive,
  ArrowLeft,
  CircleAlert,
  Film,
  Layers,
  ListChecks,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { Link, NavLink, Outlet, useParams } from "react-router";
import { motion } from "motion/react";

import { StudioShell } from "@/components/layout/StudioShell";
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
  const detailQuery = useProjectDetail(projectId);
  const updateProject = useUpdateProject(projectId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerSession, setDrawerSession] = useState(0);

  if (detailQuery.isPending) {
    return (
      <StudioShell breadcrumbs={[{ label: "Đang tải project…" }]}>
        <div className="space-y-6" aria-busy="true">
          <Skeleton className="h-5 w-36" />
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
            <div className="space-y-2">
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-96" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28" />
              <Skeleton className="h-9 w-28" />
            </div>
          </div>
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </StudioShell>
    );
  }

  if (detailQuery.isError) {
    return (
      <StudioShell breadcrumbs={[{ label: "Lỗi project" }]}>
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
      </StudioShell>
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

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "relative inline-flex h-10 items-center gap-2 px-4 text-sm font-medium transition-colors",
      isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <StudioShell breadcrumbs={[{ label: project.name }]}>
      <div className="space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Tất cả project
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {project.name}
              </h1>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  isArchived
                    ? "border-border bg-muted text-muted-foreground"
                    : "border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] text-[var(--studio-ok-ink)]",
                )}
              >
                {isArchived ? "Đã lưu trữ" : "Đang hoạt động"}
              </span>
            </div>
            <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground">
              {project.description || "Chưa có mô tả cho không gian project này."}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                updateProject.reset();
                setDrawerSession((s) => s + 1);
                setDialogOpen(true);
              }}
              className="gap-1.5"
            >
              <Pencil className="size-4" />
              Chỉnh sửa
            </Button>
            <Button
              type="button"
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
              {isArchived ? <RotateCcw className="size-4" /> : <Archive className="size-4" />}
              {isArchived ? "Mở lại project" : "Lưu trữ"}
            </Button>
          </div>
        </header>

        {/* Compact unified workspace telemetry strip */}
        <section
          aria-label="Tóm tắt tài nguyên project"
          className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <div className="px-4 py-3.5">
            <span className="block text-xs text-muted-foreground">Video nguồn</span>
            <strong className="mt-1 block font-mono text-lg font-semibold text-foreground tabular-nums">
              {project.media_count}
            </strong>
          </div>
          <div className="px-4 py-3.5">
            <span className="block text-xs text-muted-foreground">Profiles xử lý</span>
            <strong className="mt-1 block font-mono text-lg font-semibold text-foreground tabular-nums">
              {project.profiles_count}
            </strong>
          </div>
          <div className="px-4 py-3.5">
            <span className="block text-xs text-muted-foreground">Job đang chờ / chạy</span>
            <strong className="mt-1 block font-mono text-lg font-semibold text-[var(--studio-cyan-ink)] tabular-nums">
              {project.active_jobs_count}
            </strong>
          </div>
          <div className="px-4 py-3.5">
            <span className="block text-xs text-muted-foreground">Hoàn tất</span>
            <strong className="mt-1 block font-mono text-lg font-semibold text-[var(--studio-ok-ink)] tabular-nums">
              {project.completed_jobs_count}
            </strong>
          </div>
        </section>

        {/* Workspace Navigation Tabs */}
        <div className="border-b border-border">
          <nav aria-label="Phân khu project" className="-mb-px flex flex-wrap gap-1">
            <NavLink to="media" className={tabClass}>
              {({ isActive }) => (
                <>
                  <Film className="size-4" />
                  <span>Media &amp; Nguồn</span>
                  {isActive && (
                    <motion.span
                      layoutId="workspace-tab-indicator"
                      transition={STUDIO_SPRING}
                      className="absolute right-1 bottom-0 left-1 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </>
              )}
            </NavLink>
            <NavLink to="profiles" className={tabClass}>
              {({ isActive }) => (
                <>
                  <Layers className="size-4" />
                  <span>Profiles xử lý</span>
                  {isActive && (
                    <motion.span
                      layoutId="workspace-tab-indicator"
                      transition={STUDIO_SPRING}
                      className="absolute right-1 bottom-0 left-1 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </>
              )}
            </NavLink>
            <NavLink to="jobs" className={tabClass}>
              {({ isActive }) => (
                <>
                  <ListChecks className="size-4" />
                  <span>Hàng đợi Jobs</span>
                  {isActive && (
                    <motion.span
                      layoutId="workspace-tab-indicator"
                      transition={STUDIO_SPRING}
                      className="absolute right-1 bottom-0 left-1 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </>
              )}
            </NavLink>
          </nav>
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
    </StudioShell>
  );
}
