import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Clapperboard,
  Film,
  FolderPlus,
  Home,
  Layers,
  ListChecks,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings2,
  Sun,
  X,
} from "lucide-react";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { ThemeToggler } from "@animate-ui/react/primitives/effects/theme-toggler";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { PageReveal } from "@/components/ui/motion-primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { useHealthStatus } from "@/features/health/hooks";
import { ProjectDialog } from "@/features/projects/components/ProjectDialog";
import { useCreateProject, useProjectsList } from "@/features/projects/hooks/use-projects";
import type { CreateProjectWithStarterInput } from "@/features/projects/types";
import { STUDIO_FAST, STUDIO_SPRING } from "@/lib/motion";
import { useTheme } from "@/lib/theme/theme-context";
import { cn } from "@/lib/utils";
import { type BreadcrumbSegment, StudioBreadcrumbContext } from "./studio-breadcrumbs";

const SIDEBAR_STORAGE_KEY = "dubbing-studio-sidebar-collapsed";

function readInitialSidebarCollapsed(): boolean {
  if (typeof document !== "undefined") {
    return document.documentElement.getAttribute("data-sidebar") === "collapsed";
  }
  return false;
}

export function StudioLayout() {
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const { projectId } = useParams<{ projectId?: string }>();
  const [breadcrumbs, setBreadcrumbsState] = useState<BreadcrumbSegment[]>([]);
  const [collapsed, setCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [mobileOpenedPath, setMobileOpenedPath] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createSession, setCreateSession] = useState(0);
  const mobileOpen = mobileOpenedPath === location.pathname;
  const { health, isLoading, isBackendUp, isDbConnected, refresh } = useHealthStatus();

  const setBreadcrumbs = useCallback((segments: BreadcrumbSegment[]) => {
    setBreadcrumbsState(segments);
  }, []);
  const breadcrumbContextValue = useMemo(() => ({ setBreadcrumbs }), [setBreadcrumbs]);

  const createProject = useCreateProject();
  const { reset: resetCreateProject } = createProject;
  const recentProjectsQuery = useProjectsList({
    archived: false,
    query: "",
    page: 1,
    pageSize: 6,
  });

  const recentItems = recentProjectsQuery.data?.items ?? [];
  const totalActiveProjects = recentProjectsQuery.data?.total ?? 0;
  const activeProjectRecord = projectId
    ? recentItems.find((item) => item.id === projectId)
    : undefined;

  const mainNavValue =
    location.pathname === "/"
      ? "home"
      : location.pathname.startsWith("/settings")
        ? "settings"
        : null;

  const projectNavValue = !projectId
    ? null
    : location.pathname.includes("/profiles")
      ? "profiles"
      : location.pathname.includes("/jobs")
        ? "jobs"
        : "media";

  useEffect(() => {
    document.documentElement.setAttribute("data-sidebar", collapsed ? "collapsed" : "expanded");
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      // Ignore storage failures
    }
  }, [collapsed]);

  useEffect(() => {
    function isEditableTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setCollapsed((prev) => !prev);
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        const target = document.querySelector<HTMLInputElement>("[data-studio-search]");
        if (target) {
          event.preventDefault();
          target.focus();
          target.select();
        }
      } else if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "n" &&
        !createDialogOpen &&
        !isEditableTarget(event.target)
      ) {
        event.preventDefault();
        resetCreateProject();
        setMobileOpenedPath(null);
        setCreateSession((s) => s + 1);
        setCreateDialogOpen(true);
      } else if (event.key === "Escape" && mobileOpen) {
        setMobileOpenedPath(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createDialogOpen, mobileOpen, resetCreateProject]);

  function openCreateProject() {
    resetCreateProject();
    setMobileOpenedPath(null);
    setCreateSession((s) => s + 1);
    setCreateDialogOpen(true);
  }

  async function handleCreateProject(value: CreateProjectWithStarterInput) {
    const { project: created } = await createProject.mutateAsync(value);
    setCreateDialogOpen(false);
    void navigate(`/projects/${encodeURIComponent(created.id)}/media`);
  }

  const statusTone = isBackendUp && isDbConnected ? "ok" : isBackendUp ? "warn" : "danger";
  const statusLabel =
    statusTone === "ok"
      ? "PostgreSQL Sẵn sàng"
      : statusTone === "warn"
        ? "DB Mất kết nối"
        : "API Ngoại tuyến";

  const statusDotClass =
    statusTone === "ok"
      ? "bg-[var(--studio-ok-dot)]"
      : statusTone === "warn"
        ? "bg-[var(--studio-warn-ink)]"
        : "bg-[var(--studio-danger-ink)]";

  function focusSearchInput() {
    const target = document.querySelector<HTMLInputElement>("[data-studio-search]");
    if (target) {
      target.focus();
      target.select();
    }
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "group relative z-10 flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
      isActive
        ? "text-accent-foreground"
        : "text-muted-foreground hover:bg-[var(--studio-surface-hover)] hover:text-foreground",
      collapsed && "lg:justify-center lg:px-0",
    );

  const sidebarContent = (
    <div className="flex h-full flex-col px-3.5 py-5">
      <div className="flex items-center justify-between gap-2 px-1">
        <Link
          to="/"
          className={cn(
            "flex min-w-0 items-center gap-3 rounded-lg py-1 focus-visible:outline-none",
            collapsed && "lg:justify-center",
          )}
          aria-label="Dubbing Studio · Trang tổng quan"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--studio-logo-tile-border)] bg-[var(--studio-logo-tile)]">
            <BrandLogo className="size-6" />
          </span>
          <span className={cn("min-w-0", collapsed && "lg:hidden")}>
            <strong className="block truncate text-sm font-semibold tracking-tight text-foreground">
              Dubbing Studio
            </strong>
            <span className="block truncate text-xs text-muted-foreground">Local Video Studio</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpenedPath(null)}
          aria-label="Đóng thanh điều hướng"
          className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Pinned Quick-Create Project CTA */}
      <div className="mt-5">
        <Button
          type="button"
          onClick={openCreateProject}
          aria-label="Tạo project mới (Alt+N)"
          title="Tạo project mới (Alt+N)"
          className={cn(
            "h-10 w-full justify-between px-3 transition-all",
            collapsed && "lg:mx-auto lg:size-10 lg:justify-center lg:px-0",
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            {collapsed ? (
              <>
                <Plus className="hidden size-4 shrink-0 lg:block" />
                <FolderPlus className="size-4 shrink-0 lg:hidden" />
              </>
            ) : (
              <FolderPlus className="size-4 shrink-0" />
            )}
            <span className={cn("truncate", collapsed && "lg:hidden")}>Tạo project mới</span>
          </span>
          <kbd
            className={cn(
              "rounded bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-xs font-normal text-primary-foreground/90",
              collapsed && "lg:hidden",
            )}
          >
            Alt N
          </kbd>
        </Button>
      </div>

      {/* Scrollable Middle Navigation */}
      <div className="mt-5 min-h-0 flex-1 space-y-6 overflow-y-auto pr-0.5">
        <div className="space-y-1.5">
          <p
            className={cn(
              "px-3 pb-1 text-xs font-semibold text-muted-foreground",
              collapsed && "lg:sr-only",
            )}
          >
            Không gian chính
          </p>
          <Highlight
            mode="parent"
            controlledItems
            value={mainNavValue}
            click={false}
            exitDelay={0}
            transition={STUDIO_SPRING}
            className="rounded-lg border border-[var(--studio-accent-border)] bg-accent"
          >
            <nav aria-label="Điều hướng chính" className="grid gap-1">
              <HighlightItem value="home" asChild>
                <NavLink to="/" end className={navLinkClass} title="Tổng quan">
                  <Home className="size-4 shrink-0" />
                  <span className={cn(collapsed && "lg:hidden")}>Tổng quan</span>
                </NavLink>
              </HighlightItem>
              <HighlightItem value="settings" asChild>
                <NavLink to="/settings" className={navLinkClass} title="Cài đặt">
                  <Settings2 className="size-4 shrink-0" />
                  <span className={cn(collapsed && "lg:hidden")}>Cài đặt</span>
                </NavLink>
              </HighlightItem>
            </nav>
          </Highlight>
        </div>

        {projectId && (
          <div className="space-y-1.5">
            <p
              className={cn(
                "truncate px-3 pb-1 text-xs font-semibold text-muted-foreground",
                collapsed && "lg:sr-only",
              )}
              title={activeProjectRecord?.name ?? "Trong project"}
            >
              {activeProjectRecord?.name ?? "Trong project"}
            </p>
            <Highlight
              mode="parent"
              controlledItems
              value={projectNavValue}
              click={false}
              exitDelay={0}
              transition={STUDIO_SPRING}
              className="rounded-lg border border-[var(--studio-accent-border)] bg-accent"
            >
              <nav aria-label="Điều hướng project" className="grid gap-1">
                <HighlightItem value="media" asChild>
                  <NavLink
                    to={`/projects/${encodeURIComponent(projectId)}/media`}
                    className={navLinkClass}
                    title="Media"
                  >
                    <Film className="size-4 shrink-0" />
                    <span className={cn(collapsed && "lg:hidden")}>Media & Nguồn</span>
                  </NavLink>
                </HighlightItem>
                <HighlightItem value="profiles" asChild>
                  <NavLink
                    to={`/projects/${encodeURIComponent(projectId)}/profiles`}
                    className={navLinkClass}
                    title="Profiles"
                  >
                    <Layers className="size-4 shrink-0" />
                    <span className={cn(collapsed && "lg:hidden")}>Profiles xử lý</span>
                  </NavLink>
                </HighlightItem>
                <HighlightItem value="jobs" asChild>
                  <NavLink
                    to={`/projects/${encodeURIComponent(projectId)}/jobs`}
                    className={navLinkClass}
                    title="Jobs"
                  >
                    <ListChecks className="size-4 shrink-0" />
                    <span className={cn(collapsed && "lg:hidden")}>Hàng đợi Jobs</span>
                  </NavLink>
                </HighlightItem>
              </nav>
            </Highlight>
          </div>
        )}

        {/* Recent Projects Quick Switcher */}
        <div className={cn("space-y-1.5", collapsed && "lg:hidden")}>
          <div className="flex items-center justify-between gap-2 px-3 pb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <span>Dự án gần đây</span>
              {!recentProjectsQuery.isPending && !recentProjectsQuery.isError && (
                <span className="font-mono text-xs font-normal tabular-nums">
                  ({totalActiveProjects})
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={openCreateProject}
              aria-label="Tạo nhanh project"
              title="Tạo nhanh project (Alt+N)"
              className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[var(--studio-surface-hover)] hover:text-foreground"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          {recentProjectsQuery.isPending ? (
            <div className="space-y-1 px-1" aria-busy="true">
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-full rounded-lg" />
              <Skeleton className="h-8 w-full rounded-lg" />
            </div>
          ) : recentProjectsQuery.isError ? (
            <p className="px-3 py-1 text-xs text-muted-foreground">Chưa kết nối danh sách dự án</p>
          ) : recentItems.length === 0 ? (
            <button
              type="button"
              onClick={openCreateProject}
              className="flex w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-[var(--studio-border-strong)] hover:bg-[var(--studio-surface-hover)] hover:text-foreground"
            >
              <Plus className="size-3.5 shrink-0 text-[var(--studio-accent-text)]" />
              <span>Tạo project đầu tiên</span>
            </button>
          ) : (
            <Highlight
              mode="parent"
              controlledItems
              value={projectId ?? null}
              click={false}
              exitDelay={0}
              transition={STUDIO_SPRING}
              className="rounded-lg border border-[var(--studio-accent-border)] bg-accent"
            >
              <nav aria-label="Dự án gần đây" className="grid gap-1">
                {recentItems.map((item) => {
                  const isSelected = projectId === item.id;
                  return (
                    <HighlightItem key={item.id} value={item.id} asChild>
                      <Link
                        to={`/projects/${encodeURIComponent(item.id)}/media`}
                        title={item.name}
                        className={cn(
                          "relative z-10 flex h-9 items-center justify-between gap-2 rounded-lg px-2.5 text-xs transition-colors",
                          isSelected
                            ? "font-medium text-accent-foreground"
                            : "text-muted-foreground hover:bg-[var(--studio-surface-hover)] hover:text-foreground",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Clapperboard className="size-3.5 shrink-0" />
                          <span className="truncate">{item.name}</span>
                        </span>
                        {item.active_jobs_count > 0 ? (
                          <span
                            className="size-1.5 shrink-0 rounded-full bg-[var(--studio-cyan-signal)]"
                            title={`${item.active_jobs_count} job đang xử lý`}
                          />
                        ) : item.media_count > 0 ? (
                          <span className="shrink-0 font-mono text-xs tabular-nums opacity-75">
                            {item.media_count}
                          </span>
                        ) : null}
                      </Link>
                    </HighlightItem>
                  );
                })}
              </nav>
            </Highlight>
          )}
          {totalActiveProjects > recentItems.length && (
            <Link
              to="/"
              className="block px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Xem tất cả ({totalActiveProjects})
            </Link>
          )}
        </div>
      </div>

      <div className="mt-4 border-t border-sidebar-border pt-4">
        <div
          className={cn(
            "rounded-xl border border-border bg-[var(--studio-surface-inset)] p-3",
            collapsed && "lg:flex lg:justify-center lg:p-2",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={cn("size-2 shrink-0 rounded-full", statusDotClass)}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "truncate text-xs font-medium text-foreground",
                  collapsed && "lg:hidden",
                )}
              >
                {statusLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={isLoading}
              aria-label="Làm mới trạng thái backend"
              title="Làm mới trạng thái backend"
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50",
                collapsed && "lg:hidden",
              )}
            >
              <RefreshCw className={cn("size-3.5", isLoading && "animate-spin")} />
            </button>
          </div>
          <div
            className={cn(
              "mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground",
              collapsed && "lg:hidden",
            )}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Server className="size-3.5 shrink-0" />
              <span>{health?.environment ?? "local"}</span>
            </span>
            <span className="font-mono text-xs text-[var(--studio-cyan-ink)]">
              {health?.scheduler === "running" ? "sched:on" : `sched:${health?.scheduler ?? "off"}`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <StudioBreadcrumbContext.Provider value={breadcrumbContextValue}>
      <div className="min-h-screen bg-background text-foreground">
        {/* Mobile Drawer Backdrop */}
        <div
          aria-hidden="true"
          onClick={() => setMobileOpenedPath(null)}
          className={cn(
            "fixed inset-0 z-30 bg-[var(--studio-backdrop)] transition-opacity duration-150 lg:hidden",
            mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
          )}
        />

        {/* Persistent Sidebar */}
        <aside
          id="studio-sidebar"
          aria-label="Thanh bên điều hướng"
          className={cn(
            "fixed inset-y-0 left-0 z-40 border-r border-sidebar-border bg-sidebar transition-[width,transform] duration-200 ease-out",
            collapsed
              ? "lg:w-[var(--studio-sidebar-collapsed-width)]"
              : "lg:w-[var(--studio-sidebar-width)]",
            "w-[var(--studio-sidebar-width)]",
            mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          )}
        >
          {sidebarContent}
        </aside>

        {/* Main Content Area */}
        <div
          className={cn(
            "min-h-screen min-w-0 transition-[padding-left] duration-200 ease-out",
            collapsed
              ? "lg:pl-[var(--studio-sidebar-collapsed-width)]"
              : "lg:pl-[var(--studio-sidebar-width)]",
          )}
        >
          <header className="sticky top-0 z-20 flex h-[var(--studio-topbar-height)] items-center justify-between gap-4 border-b border-border bg-[var(--studio-topbar-bg)] px-4 backdrop-blur-md sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="lg:hidden"
                onClick={() => setMobileOpenedPath(location.pathname)}
                aria-label="Mở menu điều hướng"
              >
                <Menu className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="hidden lg:inline-flex"
                onClick={() => setCollapsed((prev) => !prev)}
                aria-label={collapsed ? "Mở rộng thanh bên (Ctrl+B)" : "Thu gọn thanh bên (Ctrl+B)"}
                aria-expanded={!collapsed}
                aria-controls="studio-sidebar"
                title={collapsed ? "Mở rộng thanh bên (Ctrl+B)" : "Thu gọn thanh bên (Ctrl+B)"}
              >
                {collapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </Button>

              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
                <Link
                  to="/"
                  className="truncate text-muted-foreground transition-colors hover:text-foreground"
                >
                  Không gian làm việc
                </Link>
                {breadcrumbs.map((crumb, idx) => (
                  <span key={`${crumb.label}-${idx}`} className="flex min-w-0 items-center gap-1.5">
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                    {crumb.to ? (
                      <Link
                        to={crumb.to}
                        className="truncate text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="truncate font-semibold text-foreground">{crumb.label}</span>
                    )}
                  </span>
                ))}
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={focusSearchInput}
                className="hidden h-8 items-center gap-2 rounded-lg border border-border bg-[var(--studio-surface-inset)] px-2.5 text-xs text-muted-foreground transition-colors hover:border-[var(--studio-border-strong)] hover:text-foreground sm:inline-flex"
                aria-label="Tìm nhanh (Ctrl+K)"
                title="Tìm nhanh (Ctrl+K)"
              >
                <Search className="size-3.5" />
                <span>Tìm kiếm</span>
                <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                  Ctrl K
                </kbd>
              </button>

              <ThemeToggler
                theme={theme}
                resolvedTheme={theme}
                direction="ltr"
                setTheme={(next) => {
                  if (next === "dark" || next === "light") {
                    setTheme(next);
                  }
                }}
              >
                {({ resolved, toggleTheme }) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleTheme(resolved === "dark" ? "light" : "dark")}
                    aria-label={
                      resolved === "dark"
                        ? "Chuyển sang giao diện sáng"
                        : "Chuyển sang giao diện tối"
                    }
                    aria-pressed={resolved === "light"}
                    title={
                      resolved === "dark"
                        ? "Chuyển sang giao diện sáng"
                        : "Chuyển sang giao diện tối"
                    }
                    className="gap-1.5"
                    style={{ transitionDuration: `${STUDIO_FAST.duration * 1000}ms` }}
                  >
                    {resolved === "dark" ? (
                      <Sun className="size-3.5" />
                    ) : (
                      <Moon className="size-3.5" />
                    )}
                    <span className="hidden sm:inline">{resolved === "dark" ? "Sáng" : "Tối"}</span>
                  </Button>
                )}
              </ThemeToggler>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[var(--studio-content-max-width)] px-4 py-6 sm:px-8 sm:py-8">
            <PageReveal key={location.pathname}>
              <Outlet />
            </PageReveal>
          </main>
        </div>

        <ProjectDialog
          open={createDialogOpen}
          formKey={`sidebar-new-${createSession}`}
          busy={createProject.isPending}
          error={createProject.error}
          onClose={() => {
            setCreateDialogOpen(false);
            resetCreateProject();
          }}
          onSubmit={(value) => void handleCreateProject(value)}
        />
      </div>
    </StudioBreadcrumbContext.Provider>
  );
}
