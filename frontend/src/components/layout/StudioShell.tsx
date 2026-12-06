import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronRight,
  Film,
  Home,
  Layers,
  ListChecks,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Server,
  Settings2,
  Sun,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useParams } from "react-router";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { useHealthStatus } from "@/features/health/hooks";
import { useTheme } from "@/lib/theme/theme-context";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "dubbing-studio-sidebar-collapsed";

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

interface StudioShellProps {
  breadcrumbs?: BreadcrumbSegment[];
  children: ReactNode;
}

function readInitialSidebarCollapsed(): boolean {
  if (typeof document !== "undefined") {
    return document.documentElement.getAttribute("data-sidebar") === "collapsed";
  }
  return false;
}

export function StudioShell({ breadcrumbs = [], children }: StudioShellProps) {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const { projectId } = useParams<{ projectId?: string }>();
  const [collapsed, setCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [mobileOpenedPath, setMobileOpenedPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenedPath === location.pathname;
  const { health, isLoading, isBackendUp, isDbConnected, refresh } = useHealthStatus();

  useEffect(() => {
    document.documentElement.setAttribute("data-sidebar", collapsed ? "collapsed" : "expanded");
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      // Ignore storage failures
    }
  }, [collapsed]);

  useEffect(() => {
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
      } else if (event.key === "Escape" && mobileOpen) {
        setMobileOpenedPath(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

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
      "group flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
      isActive
        ? "bg-accent text-accent-foreground border border-[var(--studio-accent-border)]"
        : "text-muted-foreground hover:bg-[var(--studio-surface-hover)] hover:text-foreground border border-transparent",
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

      <div className="mt-7 space-y-1.5">
        <p
          className={cn(
            "px-3 pb-1 text-xs font-semibold text-muted-foreground",
            collapsed && "lg:sr-only",
          )}
        >
          Không gian chính
        </p>
        <nav aria-label="Điều hướng chính" className="grid gap-1">
          <NavLink to="/" end className={navLinkClass} title="Tổng quan">
            <Home className="size-4 shrink-0" />
            <span className={cn(collapsed && "lg:hidden")}>Tổng quan</span>
          </NavLink>
          <NavLink to="/settings" className={navLinkClass} title="Cài đặt">
            <Settings2 className="size-4 shrink-0" />
            <span className={cn(collapsed && "lg:hidden")}>Cài đặt</span>
          </NavLink>
        </nav>
      </div>

      {projectId && (
        <div className="mt-7 space-y-1.5">
          <p
            className={cn(
              "px-3 pb-1 text-xs font-semibold text-muted-foreground",
              collapsed && "lg:sr-only",
            )}
          >
            Trong project
          </p>
          <nav aria-label="Điều hướng project" className="grid gap-1">
            <NavLink
              to={`/projects/${encodeURIComponent(projectId)}/media`}
              className={navLinkClass}
              title="Media"
            >
              <Film className="size-4 shrink-0" />
              <span className={cn(collapsed && "lg:hidden")}>Media & Nguồn</span>
            </NavLink>
            <NavLink
              to={`/projects/${encodeURIComponent(projectId)}/profiles`}
              className={navLinkClass}
              title="Profiles"
            >
              <Layers className="size-4 shrink-0" />
              <span className={cn(collapsed && "lg:hidden")}>Profiles xử lý</span>
            </NavLink>
            <NavLink
              to={`/projects/${encodeURIComponent(projectId)}/jobs`}
              className={navLinkClass}
              title="Jobs"
            >
              <ListChecks className="size-4 shrink-0" />
              <span className={cn(collapsed && "lg:hidden")}>Hàng đợi Jobs</span>
            </NavLink>
          </nav>
        </div>
      )}

      <div className="mt-auto border-t border-sidebar-border pt-4">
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
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpenedPath(null)}
          className="fixed inset-0 z-30 bg-[var(--studio-backdrop)] lg:hidden"
        />
      )}

      {/* Sidebar */}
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

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"
              }
              aria-pressed={theme === "light"}
              title={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
              className="gap-1.5"
            >
              {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              <span className="hidden sm:inline">{theme === "dark" ? "Sáng" : "Tối"}</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[var(--studio-content-max-width)] px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
