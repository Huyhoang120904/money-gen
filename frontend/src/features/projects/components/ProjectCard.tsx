import {
  Archive,
  ArrowUpRight,
  Clapperboard,
  Film,
  Layers,
  LoaderCircle,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { Link } from "react-router";

import { formatShortDateVi } from "@/lib/format";
import type { Project } from "@/services/projects";
import { cn } from "@/lib/utils";

interface ProjectCardProps {
  project: Project;
  busy: boolean;
  onEdit: (project: Project) => void;
  onToggleArchive: (project: Project) => void;
}

export function ProjectCard({ project, busy, onEdit, onToggleArchive }: ProjectCardProps) {
  const isArchived = Boolean(project.archived_at);

  return (
    <div className="studio-card-shell h-full">
      <article className="studio-card-body group flex h-full flex-col justify-between rounded-xl border border-border bg-card p-5 hover:border-[var(--studio-border-strong)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg border border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]">
              <Clapperboard className="size-4" />
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                isArchived
                  ? "border-border bg-muted text-muted-foreground"
                  : "border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] text-[var(--studio-ok-ink)]",
              )}
            >
              {!isArchived && (
                <span
                  className="size-1.5 rounded-full bg-[var(--studio-ok-dot)]"
                  aria-hidden="true"
                />
              )}
              {isArchived ? "Đã lưu trữ" : "Đang hoạt động"}
            </span>
          </div>

          <Link
            to={`/projects/${encodeURIComponent(project.id)}/media`}
            className="mt-4 flex items-center justify-between gap-2 rounded-md text-foreground transition-colors hover:text-[var(--studio-accent-text)]"
          >
            <h3 className="truncate text-base font-semibold tracking-tight">{project.name}</h3>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--studio-accent-text)]" />
          </Link>

          <p className="mt-1.5 line-clamp-2 min-h-[2.6rem] text-sm text-muted-foreground">
            {project.description || "Chưa có mô tả cho project này."}
          </p>
        </div>

        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-4 border-y border-border py-2.5 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Film className="size-3.5 text-[var(--studio-cyan-ink)]" />
              <strong className="font-medium text-foreground">{project.media_count}</strong> video
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-3.5 text-[var(--studio-accent-text)]" />
              <strong className="font-medium text-foreground">{project.profiles_count}</strong>{" "}
              profile
            </span>
            <span className="inline-flex items-center gap-1.5">
              <LoaderCircle
                className={cn(
                  "size-3.5",
                  project.active_jobs_count > 0 && "animate-spin text-[var(--studio-cyan-signal)]",
                )}
              />
              <strong className="font-medium text-foreground">{project.active_jobs_count}</strong>{" "}
              đang chạy
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Cập nhật {formatShortDateVi(project.updated_at)}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(project)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Pencil className="size-3.5" />
                Sửa
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onToggleArchive(project)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                {isArchived ? <RotateCcw className="size-3.5" /> : <Archive className="size-3.5" />}
                {isArchived ? "Mở lại" : "Lưu trữ"}
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
