import { useState, type FormEvent } from "react";
import { LoaderCircle, Plus, Trash2, Users } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { StudioDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { isApiError } from "@/lib/api";
import type { MediaItem } from "@/services/media";
import { speakersService } from "@/services/speakers";
import { MEDIA_QUERY_KEYS, mediaSpeakersQueryOptions } from "../queries/media.queries";

interface SpeakersDialogProps {
  open: boolean;
  projectId: string;
  media: MediaItem;
  readOnly: boolean;
  onClose: () => void;
}

export function SpeakersDialog({ open, projectId, media, readOnly, onClose }: SpeakersDialogProps) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [label, setLabel] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [voiceId, setVoiceId] = useState("");

  const speakersQuery = useQuery(mediaSpeakersQueryOptions(projectId, media.id));

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: MEDIA_QUERY_KEYS.speakers(projectId, media.id),
      }),
      queryClient.invalidateQueries({ queryKey: ["media", projectId] }),
    ]);
  };

  const addMutation = useMutation({
    mutationFn: () =>
      speakersService.create(projectId, media.id, {
        label: label.trim(),
        display_name: displayName.trim() || null,
        voice_id: voiceId.trim() || null,
      }),
    onSuccess: async () => {
      setLabel("");
      setDisplayName("");
      setVoiceId("");
      await invalidate();
      pushToast({ tone: "success", title: "Đã thêm người nói" });
    },
    onError: (err) => {
      pushToast({
        tone: "error",
        title: "Không thêm được người nói",
        description: isApiError(err) ? err.message : "Vui lòng thử lại.",
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (speakerId: string) => speakersService.remove(projectId, media.id, speakerId),
    onSuccess: async () => {
      await invalidate();
      pushToast({ tone: "info", title: "Đã xoá người nói" });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!label.trim()) return;
    addMutation.mutate();
  }

  const speakers = speakersQuery.data ?? [];

  return (
    <StudioDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={`Người nói · ${media.name}`}
      description="Gán nhãn người nói (Người A, Người B…) và preset giọng Việt cho từng video."
      icon={<Users className="size-5" />}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {speakersQuery.isPending && <Skeleton className="h-24 w-full rounded-xl" />}

        {speakersQuery.isSuccess && speakers.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-[var(--studio-surface-inset)] p-4 text-center text-xs text-muted-foreground">
            Chưa có người nói nào được gán riêng cho video này.
          </p>
        )}

        {speakersQuery.isSuccess && speakers.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border bg-[var(--studio-surface-inset)]">
            {speakers.map((sp) => (
              <li key={sp.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">{sp.label}</span>
                    {sp.display_name && (
                      <span className="truncate text-xs text-muted-foreground">
                        · {sp.display_name}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-[var(--studio-cyan-ink)]">
                    {sp.voice_id || "Dùng giọng mặc định của job"}
                  </p>
                </div>
                {!readOnly && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={removeMutation.isPending}
                    onClick={() => removeMutation.mutate(sp.id)}
                    aria-label={`Xoá ${sp.label}`}
                    className="text-[var(--studio-danger-ink)]"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {!readOnly && (
          <form className="space-y-3 border-t border-border pt-4" onSubmit={handleSubmit}>
            <p className="text-xs font-semibold text-foreground">Thêm người nói mới</p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <Input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Nhãn (vd: Người A)"
                maxLength={100}
                required
              />
              <Input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Tên (tuỳ chọn)"
                maxLength={200}
              />
              <Input
                value={voiceId}
                onChange={(event) => setVoiceId(event.target.value)}
                placeholder="Giọng (vd: mai-anh)"
                maxLength={100}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={addMutation.isPending} className="gap-1.5">
                {addMutation.isPending ? (
                  <LoaderCircle className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                Thêm người nói
              </Button>
            </div>
          </form>
        )}
      </div>
    </StudioDialog>
  );
}
