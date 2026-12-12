import { Popover } from "@animate-ui/react/primitives/base-ui/popover";
import {
  Check,
  ChevronsUpDown,
  Clapperboard,
  FolderKanban,
  Home,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type RefObject,
} from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { STUDIO_EXIT, STUDIO_FAST } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Project } from "@/services/projects";
import { normalizeProjectQuery } from "./sidebar-project-switcher";

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function subscribeToDesktopMedia(callback: () => void): () => void {
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getDesktopSnapshot(): boolean {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot(): boolean {
  return true;
}

interface SwitcherMenuBodyProps {
  activeProjectId?: string;
  projects: Project[];
  totalProjects: number;
  isPending: boolean;
  isError: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSelectProject: (projectId: string) => void;
  onCreateProject: () => void;
  onViewAllProjects: () => void;
}

function SwitcherMenuBody({
  activeProjectId,
  projects,
  totalProjects,
  isPending,
  isError,
  searchInputRef,
  onSelectProject,
  onCreateProject,
  onViewAllProjects,
}: SwitcherMenuBodyProps) {
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const normalizedQuery = normalizeProjectQuery(search);
  const filteredProjects = useMemo(() => {
    if (!normalizedQuery) return projects;
    return projects.filter((item) => normalizeProjectQuery(item.name).includes(normalizedQuery));
  }, [projects, normalizedQuery]);

  const safeIndex =
    filteredProjects.length === 0 ? -1 : Math.min(highlightedIndex, filteredProjects.length - 1);
  const activeOption = safeIndex >= 0 ? filteredProjects[safeIndex] : undefined;

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (filteredProjects.length === 0) {
      if (event.key === "Enter") {
        event.preventDefault();
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredProjects.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredProjects.length) % filteredProjects.length);
    } else if (event.key === "Enter" && activeOption) {
      event.preventDefault();
      onSelectProject(activeOption.id);
    }
  }

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
        <Search className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          ref={searchInputRef}
          type="text"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setHighlightedIndex(0);
          }}
          onKeyDown={handleSearchKeyDown}
          placeholder="Tìm nhanh project…"
          aria-label="Tìm nhanh project"
          aria-activedescendant={activeOption ? `switcher-option-${activeOption.id}` : undefined}
          className="h-6 min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        {search ? (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setHighlightedIndex(0);
              searchInputRef.current?.focus();
            }}
            aria-label="Xoá từ khoá tìm project"
            className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        ) : (
          <kbd className="shrink-0 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            Alt P
          </kbd>
        )}
      </div>

      <div
        role="listbox"
        aria-label="Chọn project"
        className="max-h-64 space-y-0.5 overflow-y-auto p-1.5"
      >
        {isPending ? (
          <div className="space-y-1 p-0.5" aria-busy="true">
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        ) : isError && projects.length === 0 ? (
          <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">
            Chưa kết nối danh sách dự án
          </p>
        ) : projects.length === 0 ? (
          <button
            type="button"
            onClick={onCreateProject}
            className="flex w-full items-center gap-2 rounded-lg border border-dashed border-border px-2.5 py-2.5 text-left text-xs text-muted-foreground transition-colors hover:border-[var(--studio-border-strong)] hover:bg-[var(--studio-surface-hover)] hover:text-foreground"
          >
            <Plus className="size-3.5 shrink-0 text-[var(--studio-accent-text)]" />
            <span>Tạo project đầu tiên</span>
          </button>
        ) : filteredProjects.length === 0 ? (
          <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">
            Không tìm thấy project khớp “{search.trim()}”.
          </p>
        ) : (
          filteredProjects.map((item, index) => {
            const isSelected = item.id === activeProjectId;
            const isHighlighted = index === safeIndex;
            return (
              <button
                key={item.id}
                id={`switcher-option-${item.id}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(index)}
                onClick={() => onSelectProject(item.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                  isHighlighted
                    ? "bg-accent text-accent-foreground"
                    : "text-popover-foreground hover:bg-[var(--studio-surface-hover)]",
                  isSelected && !isHighlighted && "bg-[var(--studio-surface-hover)] font-medium",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Clapperboard
                    className={cn(
                      "size-3.5 shrink-0",
                      isSelected ? "text-[var(--studio-accent-text)]" : "text-muted-foreground",
                    )}
                  />
                  <span className="truncate font-medium">{item.name}</span>
                  {item.archived_at && (
                    <span className="shrink-0 rounded border border-border px-1.5 py-0.5 text-xs text-muted-foreground">
                      Lưu trữ
                    </span>
                  )}
                </span>

                <span className="flex shrink-0 items-center gap-1.5">
                  {item.active_jobs_count > 0 ? (
                    <span
                      className="size-1.5 rounded-full bg-[var(--studio-cyan-signal)]"
                      title={`${item.active_jobs_count} job đang xử lý`}
                    />
                  ) : (
                    item.media_count > 0 && (
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        {item.media_count}
                      </span>
                    )
                  )}
                  {isSelected && <Check className="size-3.5 text-[var(--studio-accent-text)]" />}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="space-y-0.5 border-t border-border p-1.5">
        <button
          type="button"
          onClick={onViewAllProjects}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-[var(--studio-surface-hover)] hover:text-foreground"
        >
          <span className="inline-flex items-center gap-2">
            <Home className="size-3.5 shrink-0" />
            <span>Tất cả project</span>
          </span>
          <span className="font-mono text-xs tabular-nums">{totalProjects}</span>
        </button>
        <button
          type="button"
          onClick={onCreateProject}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-[var(--studio-surface-hover)] hover:text-foreground"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="size-3.5 shrink-0 text-[var(--studio-accent-text)]" />
            <span>Tạo project mới</span>
          </span>
          <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            Alt N
          </kbd>
        </button>
      </div>
    </>
  );
}

export interface SidebarProjectSwitcherProps {
  activeProjectId?: string;
  activeProject?: Project;
  projects: Project[];
  totalProjects: number;
  isPending: boolean;
  isError: boolean;
  collapsed: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectProject: (projectId: string) => void;
  onCreateProject: () => void;
  onViewAllProjects: () => void;
}

export function SidebarProjectSwitcher({
  activeProjectId,
  activeProject,
  projects,
  totalProjects,
  isPending,
  isError,
  collapsed,
  open,
  onOpenChange,
  onSelectProject,
  onCreateProject,
  onViewAllProjects,
}: SidebarProjectSwitcherProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isDesktop = useSyncExternalStore(
    subscribeToDesktopMedia,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  const combinedProjects = useMemo(() => {
    if (!activeProject || projects.some((item) => item.id === activeProject.id)) {
      return projects;
    }
    return [activeProject, ...projects];
  }, [activeProject, projects]);

  const positionSide = collapsed && isDesktop ? "right" : "bottom";
  const sideOffset = collapsed && isDesktop ? 24 : 6;

  const secondaryLabel = activeProject
    ? activeProject.archived_at
      ? "Đã lưu trữ"
      : `${activeProject.media_count} video · ${activeProject.profiles_count} profile`
    : isPending
      ? "Đang tải dự án…"
      : isError
        ? "Chưa kết nối API"
        : totalProjects > 0
          ? `${totalProjects} dự án hoạt động`
          : "Chưa có dự án";

  const triggerLabel = activeProject
    ? `Project hiện tại: ${activeProject.name} · Nhấn để chuyển nhanh (Alt+P)`
    : "Chuyển nhanh project (Alt+P)";

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        type="button"
        data-testid="sidebar-project-switcher"
        aria-label={triggerLabel}
        title={triggerLabel}
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-xl border border-border bg-[var(--studio-surface-inset)] px-2.5 text-left transition-colors hover:border-[var(--studio-border-strong)] hover:bg-[var(--studio-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[popup-open]:border-[var(--studio-accent-border)] data-[popup-open]:bg-accent/60",
          collapsed && "lg:mx-auto lg:size-10 lg:justify-center lg:px-0",
        )}
      >
        <span
          className={cn(
            "relative flex size-7 shrink-0 items-center justify-center rounded-lg border",
            activeProject
              ? "border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]"
              : "border-border bg-card text-muted-foreground",
          )}
        >
          {activeProject ? (
            <Clapperboard className="size-3.5" />
          ) : (
            <FolderKanban className="size-3.5" />
          )}
          {activeProject && activeProject.active_jobs_count > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-[var(--studio-cyan-signal)] ring-2 ring-[var(--studio-surface-inset)]"
              aria-hidden="true"
            />
          )}
        </span>

        <span className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
          <span className="block truncate text-xs font-semibold text-foreground">
            {activeProject?.name ?? "Chuyển nhanh project"}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{secondaryLabel}</span>
        </span>

        <ChevronsUpDown
          className={cn("size-3.5 shrink-0 text-muted-foreground", collapsed && "lg:hidden")}
        />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner
          side={positionSide}
          align="start"
          sideOffset={sideOffset}
          collisionPadding={12}
          className="z-50"
        >
          <Popover.Popup
            initialFocus={searchInputRef}
            transition={STUDIO_FAST}
            exitTransition={STUDIO_EXIT}
            className="w-[264px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[var(--studio-shadow-float)] outline-none"
          >
            <SwitcherMenuBody
              activeProjectId={activeProjectId}
              projects={combinedProjects}
              totalProjects={totalProjects}
              isPending={isPending}
              isError={isError}
              searchInputRef={searchInputRef}
              onSelectProject={onSelectProject}
              onCreateProject={onCreateProject}
              onViewAllProjects={onViewAllProjects}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
