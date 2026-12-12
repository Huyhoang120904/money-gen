import { useDeferredValue, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageReveal } from "@/components/ui/motion-primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { EnqueueJobDialog } from "@/features/jobs";
import {
  DASHBOARD_QUERY_KEYS,
  PROJECT_QUERY_KEYS,
  type ProjectWorkspaceOutletContext,
} from "@/features/projects";
import { isApiError } from "@/lib/api";
import { formatBytes, formatDurationMs, formatShortDateVi } from "@/lib/format";
import {
  mediaService,
  type MediaChanges,
  type MediaCreateInput,
  type MediaItem,
} from "@/services/media";
import { cn } from "@/lib/utils";
import { projectMediaQueryOptions } from "../queries/media.queries";
import { MediaDialog } from "./MediaDialog";

export function ProjectMediaTab() {
  const { project } = useOutletContext<ProjectWorkspaceOutletContext>();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [search, setSearch] = useState("");
  const deferredQuery = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);

  const [mediaDialogOpen, setMediaDialogOpen] = useState(false);
  const [mediaSession, setMediaSession] = useState(0);
  const [editingMedia, setEditingMedia] = useState<MediaItem | undefined>();
  const [enqueueOpen, setEnqueueOpen] = useState(false);
  const [enqueueMediaId, setEnqueueMediaId] = useState<string>("");
  const [enqueueSession, setEnqueueSession] = useState(0);

  const isArchived = Boolean(project.archived_at);
  const mediaQuery = useQuery(
    projectMediaQueryOptions(project.id, { query: deferredQuery, page, pageSize: 10 }),
  );

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["media", project.id] }),
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.detail(project.id) }),
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.lists() }),
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (payload: MediaCreateInput) => mediaService.create(project.id, payload),
    onSuccess: async (created) => {
      await invalidate();
      setMediaDialogOpen(false);
      pushToast({ tone: "success", title: "Đã thêm media", description: created.name });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: MediaChanges }) =>
      mediaService.update(project.id, id, changes),
    onSuccess: async (updated) => {
      await invalidate();
      setMediaDialogOpen(false);
      setEditingMedia(undefined);
      pushToast({ tone: "success", title: "Đã cập nhật media", description: updated.name });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (mediaId: string) => mediaService.remove(project.id, mediaId),
    onSuccess: async () => {
      await invalidate();
      pushToast({ tone: "info", title: "Đã xoá media khỏi danh sách hoạt động" });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Không thể xoá media",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const items = mediaQuery.data?.items ?? [];
  const totalPages = mediaQuery.data?.total_pages ?? 0;

  return (
    <PageReveal className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            data-studio-search
            type="search"
            aria-label="Tìm media trong project"
            placeholder="Tìm video… (Ctrl+K)"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Button
          type="button"
          size="sm"
          disabled={isArchived}
          onClick={() => {
            createMutation.reset();
            updateMutation.reset();
            setEditingMedia(undefined);
            setMediaSession((s) => s + 1);
            setMediaDialogOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="size-3.5" />
          Thêm media
        </Button>
      </div>

      {mediaQuery.isPending && (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      )}

      {mediaQuery.isSuccess && items.length === 0 && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <Film className="size-8 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium text-foreground">
            {deferredQuery ? "Không tìm thấy video phù hợp" : "Chưa có video nào trong project"}
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            Thêm video thủ công hoặc nhập trực tiếp từ thư mục input đã cấu hình trong Cài đặt.
          </p>
          {!deferredQuery && !isArchived && (
            <Button
              className="mt-4 gap-1.5"
              onClick={() => {
                setEditingMedia(undefined);
                setMediaSession((s) => s + 1);
                setMediaDialogOpen(true);
              }}
            >
              <Plus className="size-4" />
              Thêm media đầu tiên
            </Button>
          )}
        </div>
      )}

      {mediaQuery.isSuccess && items.length > 0 && (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {items.map((item) => (
            <article
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--studio-surface-hover)]"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm font-semibold text-foreground">{item.name}</h3>
                  <span className="rounded-full border border-border bg-[var(--studio-surface-inset)] px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {item.source_type}
                  </span>
                  {item.latest_job_status && (
                    <span className="rounded-full border border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] px-2 py-0.5 text-xs text-[var(--studio-cyan-ink)]">
                      Job #{item.latest_job_id}: {item.latest_job_status}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="size-3.5" />
                    {formatDurationMs(item.duration_ms)}
                  </span>
                  {item.byte_size != null && (
                    <span className="font-mono">{formatBytes(item.byte_size)}</span>
                  )}
                  {item.source_filename && (
                    <span className="max-w-md truncate font-mono">{item.source_filename}</span>
                  )}
                  <span>Thêm {formatShortDateVi(item.created_at)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  to={`/projects/${encodeURIComponent(project.id)}/media/${encodeURIComponent(item.id)}/speakers`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
                >
                  <Users className="size-3.5" />
                  Người nói ({item.speakers_count})
                </Link>
                <Button
                  type="button"
                  size="sm"
                  disabled={isArchived}
                  onClick={() => {
                    setEnqueueMediaId(item.id);
                    setEnqueueSession((s) => s + 1);
                    setEnqueueOpen(true);
                  }}
                  className="gap-1.5"
                >
                  <Play className="size-3.5" />
                  Tạo job
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={isArchived}
                  onClick={() => {
                    createMutation.reset();
                    updateMutation.reset();
                    setEditingMedia(item);
                    setMediaSession((s) => s + 1);
                    setMediaDialogOpen(true);
                  }}
                  aria-label={`Sửa ${item.name}`}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={isArchived || deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(item.id)}
                  aria-label={`Xoá ${item.name}`}
                  className="text-[var(--studio-danger-ink)]"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </article>
          ))}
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

      <MediaDialog
        open={mediaDialogOpen}
        formKey={`${editingMedia?.id ?? "new"}-${mediaSession}`}
        media={editingMedia}
        busy={createMutation.isPending || updateMutation.isPending}
        error={editingMedia ? updateMutation.error : createMutation.error}
        onClose={() => {
          setMediaDialogOpen(false);
        }}
        onCreate={(payload) => createMutation.mutate(payload)}
        onUpdate={(changes) => {
          if (editingMedia) updateMutation.mutate({ id: editingMedia.id, changes });
        }}
      />

      <EnqueueJobDialog
        open={enqueueOpen}
        formKey={`media-enqueue-${enqueueMediaId}-${enqueueSession}`}
        projectId={project.id}
        mediaItems={items}
        initialMediaId={enqueueMediaId}
        onClose={() => setEnqueueOpen(false)}
      />
    </PageReveal>
  );
}
