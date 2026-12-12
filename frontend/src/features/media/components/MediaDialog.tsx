import { useState, type FormEvent } from "react";
import { Film, FolderInput, LoaderCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { StudioDrawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { inputVideosQueryOptions } from "@/features/settings";
import { isApiError } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import type { MediaChanges, MediaCreateInput, MediaItem } from "@/services/media";
import { cn } from "@/lib/utils";

interface MediaDialogProps {
  open: boolean;
  formKey?: string;
  media?: MediaItem;
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onCreate: (payload: MediaCreateInput) => void;
  onUpdate: (changes: MediaChanges) => void;
}

interface MediaFormBodyProps {
  formId: string;
  open: boolean;
  media?: MediaItem;
  error: unknown;
  onCanSubmitChange: (canSubmit: boolean) => void;
  onCreate: (payload: MediaCreateInput) => void;
  onUpdate: (changes: MediaChanges) => void;
}

function MediaFormBody({
  formId,
  open,
  media,
  error,
  onCanSubmitChange,
  onCreate,
  onUpdate,
}: MediaFormBodyProps) {
  const isEditing = Boolean(media);
  const [sourceMode, setSourceMode] = useState<"input_dir" | "manual">("manual");
  const [selectedRelativePath, setSelectedRelativePath] = useState("");
  const [name, setName] = useState(media?.name ?? "");
  const [sourceFilename, setSourceFilename] = useState(media?.source_filename ?? "");
  const [durationSeconds, setDurationSeconds] = useState(
    media ? String(Math.round(media.duration_ms / 1000)) : "0",
  );

  const inputVideosQuery = useQuery({
    ...inputVideosQueryOptions(),
    enabled: open && !isEditing && sourceMode === "input_dir",
  });

  function updateSourceMode(mode: "input_dir" | "manual") {
    setSourceMode(mode);
    onCanSubmitChange(isEditing || mode === "manual" || Boolean(selectedRelativePath));
  }

  function updateSelectedFile(pathValue: string) {
    setSelectedRelativePath(pathValue);
    onCanSubmitChange(isEditing || sourceMode === "manual" || Boolean(pathValue));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sec = Math.max(0, Number(durationSeconds) || 0);
    const durationMs = Math.round(sec * 1000);

    if (isEditing) {
      const cleaned = name.trim();
      if (!cleaned) return;
      onUpdate({
        name: cleaned,
        source_filename: sourceFilename.trim() || null,
        duration_ms: durationMs,
      });
      return;
    }

    if (sourceMode === "input_dir") {
      if (!selectedRelativePath) return;
      onCreate({
        source_type: "input_dir",
        source_relative_path: selectedRelativePath,
        name: name.trim() || null,
        duration_ms: durationMs,
      });
    } else {
      const cleaned = name.trim();
      if (!cleaned) return;
      onCreate({
        source_type: "manual",
        name: cleaned,
        source_filename: sourceFilename.trim() || null,
        duration_ms: durationMs,
      });
    }
  }

  const inputFiles = inputVideosQuery.data?.items ?? [];

  return (
    <form id={formId} className="space-y-4" onSubmit={handleSubmit}>
      {!isEditing && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={sourceMode === "manual"}
            onClick={() => updateSourceMode("manual")}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors",
              sourceMode === "manual"
                ? "border-[var(--studio-accent-border)] bg-accent text-accent-foreground"
                : "border-border bg-[var(--studio-surface-inset)] text-muted-foreground hover:text-foreground",
            )}
          >
            <Film className="size-3.5" />
            Nhập thông tin
          </button>
          <button
            type="button"
            aria-pressed={sourceMode === "input_dir"}
            onClick={() => updateSourceMode("input_dir")}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors",
              sourceMode === "input_dir"
                ? "border-[var(--studio-accent-border)] bg-accent text-accent-foreground"
                : "border-border bg-[var(--studio-surface-inset)] text-muted-foreground hover:text-foreground",
            )}
          >
            <FolderInput className="size-3.5" />
            Chọn từ thư mục input
          </button>
        </div>
      )}

      {!isEditing && sourceMode === "input_dir" && (
        <div className="space-y-1.5">
          <label htmlFor="media-input-file" className="block text-xs font-medium text-foreground">
            File trong thư mục input
          </label>
          {inputVideosQuery.isPending ? (
            <p className="text-xs text-muted-foreground">Đang quét thư mục input…</p>
          ) : !inputVideosQuery.data?.input_directory ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              Chưa cấu hình thư mục input trong trang Cài đặt.
            </p>
          ) : inputFiles.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              Không tìm thấy file .mp4 / .mov / .mkv nào trong{" "}
              <span className="font-mono">{inputVideosQuery.data.input_directory}</span>.
            </p>
          ) : (
            <select
              id="media-input-file"
              value={selectedRelativePath}
              onChange={(event) => updateSelectedFile(event.target.value)}
              required
              className="flex h-10 w-full rounded-lg border border-input bg-[var(--studio-surface-inset)] px-3 text-sm text-foreground"
            >
              <option value="">— Chọn file video —</option>
              {inputFiles.map((file) => (
                <option key={file.relative_path} value={file.relative_path}>
                  {file.relative_path} ({formatBytes(file.byte_size)})
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="media-name-input" className="font-medium text-foreground">
            Tên hiển thị
          </label>
          {!isEditing && sourceMode === "input_dir" && (
            <span className="text-muted-foreground">Bỏ trống sẽ lấy tên file</span>
          )}
        </div>
        <Input
          id="media-name-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Tập 01 · Chuyến tàu đêm"
          maxLength={255}
          required={isEditing || sourceMode === "manual"}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {(isEditing || sourceMode === "manual") && (
          <div className="space-y-1.5">
            <label
              htmlFor="media-filename-input"
              className="block text-xs font-medium text-foreground"
            >
              Tên file gốc (tuỳ chọn)
            </label>
            <Input
              id="media-filename-input"
              value={sourceFilename}
              onChange={(event) => setSourceFilename(event.target.value)}
              placeholder="episode-01.mp4"
              maxLength={512}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="media-duration-input"
            className="block text-xs font-medium text-foreground"
          >
            Thời lượng (giây)
          </label>
          <Input
            id="media-duration-input"
            type="number"
            min={0}
            step={1}
            value={durationSeconds}
            onChange={(event) => setDurationSeconds(event.target.value)}
            className="font-mono tabular-nums"
          />
        </div>
      </div>

      {error != null && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-3 py-2 text-xs text-[var(--studio-danger-ink)]"
        >
          {isApiError(error) ? error.message : "Không thể lưu media."}
        </p>
      )}
    </form>
  );
}

export function MediaDialog({
  open,
  formKey,
  media,
  busy,
  error,
  onClose,
  onCreate,
  onUpdate,
}: MediaDialogProps) {
  const isEditing = Boolean(media);
  const formId = "media-drawer-form";
  const [canSubmit, setCanSubmit] = useState(true);

  return (
    <StudioDrawer
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setCanSubmit(true);
          onClose();
        }
      }}
      title={isEditing ? "Chỉnh sửa media" : "Thêm video vào project"}
      description={
        isEditing
          ? "Cập nhật tên hiển thị hoặc thời lượng tham chiếu của media."
          : "Đăng ký video thủ công hoặc chọn trực tiếp từ thư mục input đã cấu hình."
      }
      icon={<Film className="size-5" />}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Huỷ
          </Button>
          <Button type="submit" form={formId} disabled={busy || !canSubmit} className="gap-2">
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {isEditing ? "Lưu thay đổi" : "Thêm media"}
          </Button>
        </div>
      }
    >
      <MediaFormBody
        key={formKey ?? media?.id ?? "new"}
        formId={formId}
        open={open}
        media={media}
        error={error}
        onCanSubmitChange={setCanSubmit}
        onCreate={onCreate}
        onUpdate={onUpdate}
      />
    </StudioDrawer>
  );
}
