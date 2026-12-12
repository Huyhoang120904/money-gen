import { useState, type FormEvent } from "react";
import { Archive, Layers, LoaderCircle, Pencil, Plus, RotateCcw, Star } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Highlight, HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { useOutletContext } from "react-router";

import { Button } from "@/components/ui/button";
import { StudioDrawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { PageReveal } from "@/components/ui/motion-primitives";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import {
  DASHBOARD_QUERY_KEYS,
  PROJECT_QUERY_KEYS,
  type ProjectWorkspaceOutletContext,
} from "@/features/projects";
import { isApiError } from "@/lib/api";
import { formatShortDateVi } from "@/lib/format";
import { STUDIO_SPRING } from "@/lib/motion";
import {
  profilesService,
  type ProcessingMode,
  type ProcessingProfile,
  type ProfileChanges,
  type ProfileCreateInput,
} from "@/services/profiles";
import { cn } from "@/lib/utils";
import { PROFILE_QUERY_KEYS, projectProfilesQueryOptions } from "../queries/profiles.queries";

const MODE_LABELS: Record<ProcessingMode, string> = {
  sub: "Chỉ phụ đề (SRT)",
  dub: "Chỉ lồng tiếng (MP4)",
  both: "Phụ đề + Lồng tiếng",
};

function ProfileFormBody({
  formId,
  profile,
  error,
  onSubmit,
}: {
  formId: string;
  profile?: ProcessingProfile;
  error: unknown;
  onSubmit: (value: ProfileCreateInput) => void;
}) {
  const [name, setName] = useState(profile?.name ?? "");
  const [mode, setMode] = useState<ProcessingMode>(profile?.mode ?? "both");
  const [defaultVoice, setDefaultVoice] = useState<string>(
    typeof profile?.options_json?.default_voice_id === "string"
      ? profile.options_json.default_voice_id
      : "",
  );
  const [isDefault, setIsDefault] = useState<boolean>(profile?.is_default ?? false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) return;
    const optionsJson: Record<string, unknown> = { ...(profile?.options_json ?? {}) };
    if (defaultVoice.trim()) {
      optionsJson.default_voice_id = defaultVoice.trim();
    } else {
      delete optionsJson.default_voice_id;
    }
    onSubmit({
      name: cleaned,
      mode,
      options_json: optionsJson,
      is_default: isDefault,
    });
  }

  return (
    <form id={formId} className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-1.5">
        <label htmlFor="profile-name" className="block text-xs font-medium text-foreground">
          Tên profile
        </label>
        <Input
          id="profile-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Bản Việt hoàn chỉnh"
          maxLength={200}
          required
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-foreground">Chế độ đầu ra</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(["sub", "dub", "both"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => setMode(option)}
              className={cn(
                "rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                mode === option
                  ? "border-[var(--studio-accent-border)] bg-accent font-semibold text-accent-foreground"
                  : "border-border bg-[var(--studio-surface-inset)] text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="block font-mono uppercase">{option}</span>
              <span className="mt-0.5 block opacity-85">{MODE_LABELS[option]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="profile-voice" className="font-medium text-foreground">
            Giọng preset mặc định
          </label>
          <span className="text-muted-foreground">Tuỳ chọn</span>
        </div>
        <Input
          id="profile-voice"
          value={defaultVoice}
          onChange={(event) => setDefaultVoice(event.target.value)}
          placeholder="Ví dụ: mai-anh hoặc hai-dang"
          maxLength={100}
        />
      </div>

      <label className="flex items-center gap-2.5 text-sm text-foreground">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(event) => setIsDefault(event.target.checked)}
          className="size-4 rounded border-input accent-primary"
        />
        <span>Đặt làm profile mặc định của project</span>
      </label>

      {error != null && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-3 py-2 text-xs text-[var(--studio-danger-ink)]"
        >
          {isApiError(error) ? error.message : "Không thể lưu profile."}
        </p>
      )}
    </form>
  );
}

function ProfileDialog({
  open,
  formKey,
  profile,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  open: boolean;
  formKey?: string;
  profile?: ProcessingProfile;
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (value: ProfileCreateInput) => void;
}) {
  const formId = "profile-drawer-form";

  return (
    <StudioDrawer
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={profile ? "Chỉnh sửa profile xử lý" : "Tạo profile xử lý"}
      description="Lưu cấu hình mode, giọng mặc định và tuỳ chọn xuất để tái sử dụng cho nhiều video."
      icon={<Layers className="size-5" />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Huỷ
          </Button>
          <Button type="submit" form={formId} disabled={busy} className="gap-2">
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {profile ? "Lưu thay đổi" : "Tạo profile"}
          </Button>
        </div>
      }
    >
      <ProfileFormBody
        key={formKey ?? profile?.id ?? "new"}
        formId={formId}
        profile={profile}
        error={error}
        onSubmit={onSubmit}
      />
    </StudioDrawer>
  );
}

export function ProjectProfilesTab() {
  const { project } = useOutletContext<ProjectWorkspaceOutletContext>();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [drawerSession, setDrawerSession] = useState(0);
  const [editing, setEditing] = useState<ProcessingProfile | undefined>();

  const profilesQuery = useQuery(projectProfilesQueryOptions(project.id, showArchived));
  const isProjectArchived = Boolean(project.archived_at);

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all }),
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.detail(project.id) }),
      queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.lists() }),
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
    ]);
  };

  const createProfile = useMutation({
    mutationFn: (payload: ProfileCreateInput) => profilesService.create(project.id, payload),
    onSuccess: async (created) => {
      await invalidateAll();
      setDialogOpen(false);
      pushToast({ tone: "success", title: "Đã tạo profile", description: created.name });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Không tạo được profile",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const updateProfile = useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: ProfileChanges }) =>
      profilesService.update(project.id, id, changes),
    onSuccess: async (updated) => {
      await invalidateAll();
      setDialogOpen(false);
      setEditing(undefined);
      pushToast({ tone: "success", title: "Đã cập nhật profile", description: updated.name });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Cập nhật profile thất bại",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const items = profilesQuery.data ?? [];

  return (
    <PageReveal className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Highlight
          mode="parent"
          controlledItems
          value={showArchived ? "archived" : "active"}
          click={false}
          exitDelay={0}
          transition={STUDIO_SPRING}
          className="rounded-md bg-card"
        >
          <div className="inline-flex h-8 rounded-lg border border-border bg-[var(--studio-surface-inset)] p-0.5">
            <HighlightItem value="active" asChild>
              <button
                type="button"
                aria-pressed={!showArchived}
                onClick={() => setShowArchived(false)}
                className={cn(
                  "relative z-10 rounded-md px-3 text-xs transition-colors",
                  !showArchived
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                Đang dùng
              </button>
            </HighlightItem>
            <HighlightItem value="archived" asChild>
              <button
                type="button"
                aria-pressed={showArchived}
                onClick={() => setShowArchived(true)}
                className={cn(
                  "relative z-10 rounded-md px-3 text-xs transition-colors",
                  showArchived
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                Đã lưu trữ
              </button>
            </HighlightItem>
          </div>
        </Highlight>

        <Button
          type="button"
          size="sm"
          disabled={isProjectArchived}
          onClick={() => {
            createProfile.reset();
            updateProfile.reset();
            setEditing(undefined);
            setDrawerSession((s) => s + 1);
            setDialogOpen(true);
          }}
          className="gap-1.5"
        >
          <Plus className="size-3.5" />
          Thêm profile
        </Button>
      </div>

      {profilesQuery.isPending && (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      )}

      {profilesQuery.isSuccess && items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            {showArchived ? "Chưa có profile nào bị lưu trữ" : "Project chưa có profile xử lý nào"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tạo bộ cấu hình mặc định (như Bản Việt hoàn chỉnh hoặc Sub kiểm tra) để xếp hàng job
            nhanh.
          </p>
        </div>
      )}

      {profilesQuery.isSuccess && items.length > 0 && (
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const voiceId =
              typeof item.options_json?.default_voice_id === "string"
                ? item.options_json.default_voice_id
                : null;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-card p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold text-foreground">{item.name}</h3>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full border border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] px-2.5 py-0.5 font-mono text-xs text-[var(--studio-cyan-ink)]">
                        {item.mode}
                      </span>
                      {item.is_default && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--studio-ok-ink)]">
                          <Star className="size-3 fill-current" />
                          Mặc định
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {MODE_LABELS[item.mode]}
                    {voiceId ? ` · Giọng preset: ${voiceId}` : ""}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    Cập nhật {formatShortDateVi(item.updated_at)}
                  </span>
                  <div className="flex items-center gap-1">
                    {!item.archived_at && !item.is_default && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={isProjectArchived || updateProfile.isPending}
                        onClick={() =>
                          updateProfile.mutate({ id: item.id, changes: { is_default: true } })
                        }
                        className="gap-1"
                      >
                        <Star className="size-3" />
                        Đặt mặc định
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={isProjectArchived}
                      onClick={() => {
                        createProfile.reset();
                        updateProfile.reset();
                        setEditing(item);
                        setDrawerSession((s) => s + 1);
                        setDialogOpen(true);
                      }}
                      className="gap-1"
                    >
                      <Pencil className="size-3" />
                      Sửa
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={isProjectArchived || updateProfile.isPending}
                      onClick={() =>
                        updateProfile.mutate({
                          id: item.id,
                          changes: { archived: !item.archived_at },
                        })
                      }
                      className="gap-1"
                    >
                      {item.archived_at ? (
                        <RotateCcw className="size-3" />
                      ) : (
                        <Archive className="size-3" />
                      )}
                      {item.archived_at ? "Mở lại" : "Lưu trữ"}
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProfileDialog
        open={dialogOpen}
        formKey={`${editing?.id ?? "new"}-${drawerSession}`}
        profile={editing}
        busy={createProfile.isPending || updateProfile.isPending}
        error={editing ? updateProfile.error : createProfile.error}
        onClose={() => {
          setDialogOpen(false);
        }}
        onSubmit={(value) => {
          if (editing) {
            updateProfile.mutate({ id: editing.id, changes: value });
          } else {
            createProfile.mutate(value);
          }
        }}
      />
    </PageReveal>
  );
}
