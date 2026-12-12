import { useDeferredValue, useState } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clapperboard,
  Plus,
  Search,
} from "lucide-react";
import { Fade } from "@animate-ui/react/primitives/effects/fade";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { useNavigate, useSearchParams } from "react-router";

import { useStudioBreadcrumbs } from "@/components/layout/studio-breadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isApiError } from "@/lib/api";
import { STUDIO_EASE_OUT, STUDIO_SPRING } from "@/lib/motion";
import type { Project } from "@/services/projects";
import {
  useCreateProject,
  useGlobalDashboardSummary,
  useProjectsList,
  useUpdateProject,
} from "../hooks";
import type { CreateProjectWithStarterInput } from "../types";
import { GlobalOverviewStrip } from "./GlobalOverviewStrip";
import { ProjectCard } from "./ProjectCard";
import { ProjectDialog } from "./ProjectDialog";
import { ProjectsSkeleton } from "./ProjectsSkeleton";
import { StudioHeroBanner } from "./StudioHeroBanner";

const PAGE_SIZE = 9;

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const archived = searchParams.get("archived") === "1";
  const pageParam = Number(searchParams.get("page") || "1");
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;
  const searchParam = searchParams.get("q") ?? "";

  const [searchInput, setSearchInput] = useState(searchParam);
  const deferredQuery = useDeferredValue(searchInput.trim());

  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerSession, setDrawerSession] = useState(0);
  const [editingProject, setEditingProject] = useState<Project | undefined>();

  const projectsQuery = useProjectsList({
    archived,
    query: deferredQuery,
    page,
    pageSize: PAGE_SIZE,
  });
  const summaryQuery = useGlobalDashboardSummary();

  const createProject = useCreateProject();
  const updateProject = useUpdateProject();

  const items = projectsQuery.data?.items ?? [];
  const total = projectsQuery.data?.total ?? 0;
  const totalPages = projectsQuery.data?.total_pages ?? 0;
  const totalActiveJobs = items.reduce((sum, item) => sum + item.active_jobs_count, 0);
  const summary = summaryQuery.data;
  const heroActiveProjects = summary?.projects.active ?? (archived ? 0 : total);
  const heroActiveJobs = summary?.jobs.active ?? totalActiveJobs;

  function updateQueryParams(next: { q?: string; archived?: boolean; page?: number }) {
    const updated = new URLSearchParams(searchParams);
    if (next.q !== undefined) {
      if (next.q) updated.set("q", next.q);
      else updated.delete("q");
    }
    if (next.archived !== undefined) {
      if (next.archived) updated.set("archived", "1");
      else updated.delete("archived");
    }
    if (next.page !== undefined) {
      if (next.page > 1) updated.set("page", String(next.page));
      else updated.delete("page");
    }
    setSearchParams(updated, { replace: true });
  }

  function openCreateDialog() {
    createProject.reset();
    updateProject.reset();
    setEditingProject(undefined);
    setDrawerSession((s) => s + 1);
    setDialogOpen(true);
  }

  function openEditDialog(project: Project) {
    createProject.reset();
    updateProject.reset();
    setEditingProject(project);
    setDrawerSession((s) => s + 1);
    setDialogOpen(true);
  }

  async function handleDialogSubmit(value: CreateProjectWithStarterInput) {
    if (editingProject) {
      await updateProject.mutateAsync({
        id: editingProject.id,
        changes: { name: value.name, description: value.description },
      });
      setDialogOpen(false);
      setEditingProject(undefined);
    } else {
      const { project: created } = await createProject.mutateAsync(value);
      setDialogOpen(false);
      void navigate(`/projects/${encodeURIComponent(created.id)}`);
    }
  }

  useStudioBreadcrumbs([{ label: "Tổng quan" }]);

  return (
    <>
      <div className="space-y-3.5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Tổng quan Studio
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Quản lý các không gian dự án, nguồn video và cấu hình xử lý lồng tiếng trên máy.
            </p>
          </div>
          <Button size="sm" onClick={openCreateDialog} className="gap-1.5">
            <Plus className="size-3.5" />
            Tạo project
          </Button>
        </header>

        <StudioHeroBanner
          totalProjects={heroActiveProjects}
          activeJobs={heroActiveJobs}
          onCreateProject={openCreateDialog}
        />

        <GlobalOverviewStrip
          onCreateProject={openCreateDialog}
          onFilterArchived={(nextArchived) =>
            updateQueryParams({ archived: nextArchived, page: 1 })
          }
        />

        <section aria-labelledby="projects-section-heading" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-baseline gap-2.5">
              <h2 id="projects-section-heading" className="text-base font-semibold text-foreground">
                {archived ? "Project đã lưu trữ" : "Project đang hoạt động"}
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {projectsQuery.isLoading ? "Đang tải…" : `${total} project`}
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
              <div className="relative min-w-52 flex-1 sm:flex-initial">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  data-studio-search
                  type="search"
                  aria-label="Tìm project theo tên"
                  placeholder="Tìm project… (Ctrl+K)"
                  value={searchInput}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSearchInput(value);
                    updateQueryParams({ q: value, page: 1 });
                  }}
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <Highlight
                mode="parent"
                controlledItems
                value={archived ? "archived" : "active"}
                click={false}
                exitDelay={0}
                transition={STUDIO_SPRING}
                className="rounded-md bg-card"
              >
                <div
                  role="group"
                  aria-label="Lọc trạng thái project"
                  className="inline-flex h-8 rounded-lg border border-border bg-[var(--studio-surface-inset)] p-0.5"
                >
                  <HighlightItem value="active" asChild>
                    <button
                      type="button"
                      aria-pressed={!archived}
                      onClick={() => updateQueryParams({ archived: false, page: 1 })}
                      className={
                        !archived
                          ? "relative z-10 rounded-md px-3 text-xs font-semibold text-foreground"
                          : "relative z-10 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                      }
                    >
                      Hoạt động
                    </button>
                  </HighlightItem>
                  <HighlightItem value="archived" asChild>
                    <button
                      type="button"
                      aria-pressed={archived}
                      onClick={() => updateQueryParams({ archived: true, page: 1 })}
                      className={
                        archived
                          ? "relative z-10 inline-flex items-center gap-1.5 rounded-md px-3 text-xs font-semibold text-foreground"
                          : "relative z-10 inline-flex items-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                      }
                    >
                      <Archive className="size-3.5" />
                      Lưu trữ
                    </button>
                  </HighlightItem>
                </div>
              </Highlight>
            </div>
          </div>

          {projectsQuery.isPending && <ProjectsSkeleton />}

          {projectsQuery.isError && (
            <div className="flex flex-col items-center rounded-xl border border-[var(--studio-danger-border)] bg-card p-8 text-center">
              <CircleAlert className="size-7 text-[var(--studio-danger-ink)]" />
              <h3 className="mt-3 text-base font-semibold text-foreground">
                Không tải được danh sách project
              </h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {isApiError(projectsQuery.error)
                  ? projectsQuery.error.message
                  : "Vui lòng kiểm tra kết nối tới backend API."}
              </p>
              <Button className="mt-4" onClick={() => void projectsQuery.refetch()}>
                Thử lại
              </Button>
            </div>
          )}

          {projectsQuery.isSuccess && items.length === 0 && (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl border border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]">
                <Clapperboard className="size-6" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">
                {deferredQuery
                  ? "Không tìm thấy project phù hợp"
                  : archived
                    ? "Chưa có project nào được lưu trữ"
                    : "Bắt đầu với project đầu tiên"}
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                {deferredQuery
                  ? "Thử tìm kiếm với từ khoá ngắn hơn hoặc chuyển sang danh sách lưu trữ."
                  : archived
                    ? "Các project bạn lưu trữ từ Tổng quan sẽ xuất hiện tại đây để tra cứu lại."
                    : "Tạo một project mới để quản lý video nguồn, cấu hình xử lý và hàng đợi lồng tiếng."}
              </p>
              {!deferredQuery && !archived && (
                <Button className="mt-5 gap-2" onClick={openCreateDialog}>
                  <Plus className="size-4" />
                  Tạo project
                </Button>
              )}
            </div>
          )}

          {projectsQuery.isSuccess && items.length > 0 && (
            <Fade
              key={`${archived ? "arch" : "act"}-${page}-${deferredQuery}`}
              initialOpacity={0}
              opacity={1}
              transition={{ duration: 0.16, ease: STUDIO_EASE_OUT }}
              className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
            >
              {items.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  busy={updateProject.isPending}
                  onEdit={openEditDialog}
                  onToggleArchive={(target) =>
                    updateProject.mutate({
                      id: target.id,
                      changes: { archived: !target.archived_at },
                    })
                  }
                />
              ))}
            </Fade>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground tabular-nums">
              <span>
                Trang <strong className="text-foreground">{page}</strong> / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateQueryParams({ page: page - 1 })}
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="size-4" />
                  Trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => updateQueryParams({ page: page + 1 })}
                  aria-label="Trang sau"
                >
                  Sau
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <ProjectDialog
        open={dialogOpen}
        formKey={`${editingProject?.id ?? "new"}-${drawerSession}`}
        project={editingProject}
        busy={createProject.isPending || updateProject.isPending}
        error={editingProject ? updateProject.error : createProject.error}
        onClose={() => {
          setDialogOpen(false);
          createProject.reset();
          updateProject.reset();
        }}
        onSubmit={(value) => void handleDialogSubmit(value)}
      />
    </>
  );
}
