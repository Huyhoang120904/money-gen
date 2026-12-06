import { useDeferredValue, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Clock,
  Film,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Link, useParams } from "react-router";

import { StudioShell } from "@/components/layout/StudioShell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { useProjectDetail } from "@/features/projects";
import { isApiError } from "@/lib/api";
import { formatBytes, formatDurationMs } from "@/lib/format";
import { STUDIO_EASE_OUT, STUDIO_EXIT, STUDIO_NORMAL } from "@/lib/motion";
import { speakersService, type MediaSpeaker } from "@/services/speakers";
import { cn } from "@/lib/utils";
import {
  MEDIA_QUERY_KEYS,
  mediaDetailQueryOptions,
  mediaSpeakersQueryOptions,
} from "../queries/media.queries";

export function MediaSpeakersPage() {
  const { projectId = "", mediaId = "" } = useParams<{ projectId: string; mediaId: string }>();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const projectQuery = useProjectDetail(projectId);
  const mediaQuery = useQuery(mediaDetailQueryOptions(projectId, mediaId));
  const speakersQuery = useQuery(mediaSpeakersQueryOptions(projectId, mediaId));

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim().toLowerCase());

  const [label, setLabel] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [voiceId, setVoiceId] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editVoiceId, setEditVoiceId] = useState("");

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEYS.speakers(projectId, mediaId) }),
      queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEYS.detail(projectId, mediaId) }),
      queryClient.invalidateQueries({ queryKey: ["media", projectId] }),
    ]);
  };

  const addMutation = useMutation({
    mutationFn: () =>
      speakersService.create(projectId, mediaId, {
        label: label.trim(),
        display_name: displayName.trim() || null,
        voice_id: voiceId.trim() || null,
      }),
    onSuccess: async () => {
      setLabel("");
      setDisplayName("");
      setVoiceId("");
      await invalidate();
      pushToast({ tone: "success", title: "Đã thêm người nói mới" });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Không thêm được người nói",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (speakerId: string) =>
      speakersService.update(projectId, mediaId, speakerId, {
        label: editLabel.trim(),
        display_name: editDisplayName.trim() || null,
        voice_id: editVoiceId.trim() || null,
      }),
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
      pushToast({ tone: "success", title: "Đã cập nhật người nói" });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Cập nhật người nói thất bại",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (speakerId: string) => speakersService.remove(projectId, mediaId, speakerId),
    onSuccess: async () => {
      await invalidate();
      pushToast({ tone: "info", title: "Đã xoá người nói" });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Không thể xoá người nói",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  function startEditing(speaker: MediaSpeaker) {
    setEditingId(speaker.id);
    setEditLabel(speaker.label);
    setEditDisplayName(speaker.display_name ?? "");
    setEditVoiceId(speaker.voice_id ?? "");
  }

  function handleAddSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!label.trim()) return;
    addMutation.mutate();
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>, speakerId: string) {
    event.preventDefault();
    if (!editLabel.trim()) return;
    updateMutation.mutate(speakerId);
  }

  const mediaListPath = `/projects/${encodeURIComponent(projectId)}/media`;

  if (projectQuery.isPending || mediaQuery.isPending) {
    return (
      <StudioShell
        breadcrumbs={[
          { label: "Media & Nguồn", to: mediaListPath },
          { label: "Đang tải người nói…" },
        ]}
      >
        <div className="space-y-6" aria-busy="true">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-12 w-80" />
          <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
            <Skeleton className="h-72 rounded-xl" />
            <Skeleton className="h-72 rounded-xl" />
          </div>
        </div>
      </StudioShell>
    );
  }

  if (projectQuery.isError || mediaQuery.isError || !projectQuery.data || !mediaQuery.data) {
    const err = mediaQuery.error ?? projectQuery.error;
    return (
      <StudioShell breadcrumbs={[{ label: "Không tìm thấy media" }]}>
        <div className="mx-auto my-12 flex max-w-lg flex-col items-center rounded-2xl border border-[var(--studio-danger-border)] bg-card p-8 text-center">
          <CircleAlert className="size-8 text-[var(--studio-danger-ink)]" />
          <h1 className="mt-4 text-xl font-semibold text-foreground">
            Không mở được trang người nói
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isApiError(err) ? err.message : "Media không tồn tại hoặc backend tạm gián đoạn."}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <Link
              to={mediaListPath}
              className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
            >
              <ArrowLeft className="size-4" />
              Về Media &amp; Nguồn
            </Link>
            <Button onClick={() => void mediaQuery.refetch()}>Thử lại</Button>
          </div>
        </div>
      </StudioShell>
    );
  }

  const { project } = projectQuery.data;
  const media = mediaQuery.data;
  const readOnly = Boolean(project.archived_at);
  const allSpeakers = speakersQuery.data ?? [];

  const filteredSpeakers = deferredSearch
    ? allSpeakers.filter((sp) => {
        const hay = `${sp.label} ${sp.display_name ?? ""} ${sp.voice_id ?? ""}`.toLowerCase();
        return hay.includes(deferredSearch);
      })
    : allSpeakers;

  return (
    <StudioShell
      breadcrumbs={[
        { label: project.name, to: mediaListPath },
        { label: "Media & Nguồn", to: mediaListPath },
        { label: media.name },
        { label: "Người nói" },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="min-w-0 space-y-2">
            <Link
              to={mediaListPath}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Quay lại Media &amp; Nguồn
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Người nói &middot; {media.name}
              </h1>
              {readOnly && (
                <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                  Project đã lưu trữ (chỉ đọc)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Film className="size-3.5 text-[var(--studio-cyan-ink)]" />
                {media.source_filename || media.source_type}
              </span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="size-3.5" />
                {formatDurationMs(media.duration_ms)}
              </span>
              {media.byte_size != null && (
                <span className="font-mono">{formatBytes(media.byte_size)}</span>
              )}
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Users className="size-3.5 text-[var(--studio-accent-text)]" />
                {allSpeakers.length} người nói
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
          <section aria-labelledby="speakers-list-heading" className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="speakers-list-heading" className="text-base font-semibold text-foreground">
                Danh sách nhãn người nói
              </h2>
              {allSpeakers.length > 0 && (
                <div className="relative min-w-52 flex-1 sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    data-studio-search
                    type="search"
                    aria-label="Lọc người nói"
                    placeholder="Tìm nhãn, tên hoặc giọng… (Ctrl+K)"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="h-9 pl-9"
                  />
                </div>
              )}
            </div>

            {speakersQuery.isPending && (
              <div className="space-y-2" aria-busy="true">
                <Skeleton className="h-16 rounded-xl" />
                <Skeleton className="h-16 rounded-xl" />
              </div>
            )}

            {speakersQuery.isSuccess && allSpeakers.length === 0 && (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                <Users className="size-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  Chưa có người nói nào cho video này
                </p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Gán nhãn nhân vật (ví dụ Người A, Thuyết minh) kèm giọng Việt ở cột bên phải để
                  từng job đọc nhất quán.
                </p>
              </div>
            )}

            {speakersQuery.isSuccess && allSpeakers.length > 0 && filteredSpeakers.length === 0 && (
              <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
                Không có người nói nào khớp từ khoá &ldquo;{search.trim()}&rdquo;.
              </p>
            )}

            {speakersQuery.isSuccess && filteredSpeakers.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                <AnimatePresence initial={false}>
                  {filteredSpeakers.map((sp) => {
                    const isRowEditing = editingId === sp.id;
                    return (
                      <motion.li
                        key={sp.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          transition: { duration: STUDIO_NORMAL.duration, ease: STUDIO_EASE_OUT },
                        }}
                        exit={{ opacity: 0, transition: STUDIO_EXIT }}
                        className="p-4 transition-colors hover:bg-[var(--studio-surface-hover)]"
                      >
                        {isRowEditing ? (
                          <form
                            className="grid gap-2.5 sm:grid-cols-[1fr_1fr_1fr_auto]"
                            onSubmit={(event) => handleEditSubmit(event, sp.id)}
                          >
                            <Input
                              value={editLabel}
                              onChange={(event) => setEditLabel(event.target.value)}
                              placeholder="Nhãn *"
                              aria-label="Nhãn người nói"
                              maxLength={100}
                              required
                              autoFocus
                            />
                            <Input
                              value={editDisplayName}
                              onChange={(event) => setEditDisplayName(event.target.value)}
                              placeholder="Tên nhân vật"
                              aria-label="Tên hiển thị"
                              maxLength={200}
                            />
                            <Input
                              value={editVoiceId}
                              onChange={(event) => setEditVoiceId(event.target.value)}
                              placeholder="Preset giọng (vd: mai-anh)"
                              aria-label="Preset giọng"
                              maxLength={100}
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                type="submit"
                                size="sm"
                                disabled={updateMutation.isPending}
                                className="gap-1"
                              >
                                {updateMutation.isPending ? (
                                  <LoaderCircle className="size-3.5 animate-spin" />
                                ) : (
                                  <Check className="size-3.5" />
                                )}
                                Lưu
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                onClick={() => setEditingId(null)}
                                aria-label="Huỷ chỉnh sửa"
                              >
                                <X className="size-3.5" />
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-foreground">{sp.label}</span>
                                {sp.display_name && (
                                  <span className="truncate text-sm text-muted-foreground">
                                    &middot; {sp.display_name}
                                  </span>
                                )}
                              </div>
                              <p className="font-mono text-xs text-[var(--studio-cyan-ink)]">
                                {sp.voice_id
                                  ? `voice:${sp.voice_id}`
                                  : "Dùng giọng mặc định của job"}
                              </p>
                            </div>

                            {!readOnly && (
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => startEditing(sp)}
                                  className="gap-1.5"
                                >
                                  <Pencil className="size-3.5" />
                                  Sửa
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  disabled={removeMutation.isPending}
                                  onClick={() => removeMutation.mutate(sp.id)}
                                  aria-label={`Xoá ${sp.label}`}
                                  className="text-[var(--studio-danger-ink)]"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            )}
          </section>

          <aside className="rounded-xl border border-border bg-card p-5 lg:sticky lg:top-20">
            <h2 className="text-base font-semibold text-foreground">Thêm người nói</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Mỗi nhãn người nói là duy nhất trong phạm vi video này.
            </p>

            <form className="mt-4 space-y-3.5" onSubmit={handleAddSubmit}>
              <div className="space-y-1.5">
                <label
                  htmlFor="speaker-label"
                  className="block text-xs font-medium text-foreground"
                >
                  Nhãn người nói
                </label>
                <Input
                  id="speaker-label"
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="Ví dụ: Người A"
                  maxLength={100}
                  disabled={readOnly}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="speaker-display-name"
                  className="block text-xs font-medium text-foreground"
                >
                  Tên hiển thị (tuỳ chọn)
                </label>
                <Input
                  id="speaker-display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Ví dụ: Nhân vật chính"
                  maxLength={200}
                  disabled={readOnly}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="speaker-voice-id"
                  className="block text-xs font-medium text-foreground"
                >
                  Preset giọng Việt (tuỳ chọn)
                </label>
                <Input
                  id="speaker-voice-id"
                  value={voiceId}
                  onChange={(event) => setVoiceId(event.target.value)}
                  placeholder="Ví dụ: mai-anh"
                  maxLength={100}
                  disabled={readOnly}
                />
              </div>

              <Button
                type="submit"
                disabled={readOnly || addMutation.isPending}
                className="w-full gap-1.5"
              >
                {addMutation.isPending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                Thêm người nói
              </Button>
            </form>
          </aside>
        </div>
      </div>
    </StudioShell>
  );
}
