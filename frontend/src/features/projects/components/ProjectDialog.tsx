import { useState, type FormEvent } from "react";
import { FolderPlus, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { StudioDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isApiError } from "@/lib/api";
import type { Project, ProjectInput } from "@/services/projects";

interface ProjectDialogProps {
  open: boolean;
  project?: Project;
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (value: ProjectInput) => void;
}

export function ProjectDialog({
  open,
  project,
  busy,
  error,
  onClose,
  onSubmit,
}: ProjectDialogProps) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  const serverMessage = error != null ? (isApiError(error) ? error.message : String(error)) : null;
  const fieldError = isApiError(error) ? error.getFieldError("name") : null;
  const displayError = localError ?? fieldError ?? serverMessage;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName) {
      setLocalError("Tên project không được để trống.");
      return;
    }
    setLocalError(null);
    const cleanedDesc = description.trim();
    onSubmit({ name: cleanedName, description: cleanedDesc || null });
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      title={project ? "Chỉnh sửa project" : "Tạo project mới"}
      description={
        project
          ? "Cập nhật tên và mô tả không gian làm việc."
          : "Tạo không gian riêng để lưu video nguồn, profile và lịch sử xuất."
      }
      icon={<FolderPlus className="size-5" />}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="project-name-input" className="font-medium text-foreground">
              Tên project
            </label>
            <span className="font-mono text-muted-foreground tabular-nums">{name.length}/200</span>
          </div>
          <Input
            id="project-name-input"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (localError) setLocalError(null);
            }}
            placeholder="Ví dụ: Phim tài liệu Trùng Khánh"
            maxLength={200}
            required
            autoFocus
            aria-invalid={Boolean(displayError)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="project-description-input" className="font-medium text-foreground">
              Mô tả
            </label>
            <span className="text-muted-foreground">Tuỳ chọn</span>
          </div>
          <Textarea
            id="project-description-input"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ghi chú nội dung, giọng đọc hoặc thuật ngữ chung…"
            maxLength={5000}
            rows={3}
          />
        </div>

        {displayError && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-3 py-2 text-xs text-[var(--studio-danger-ink)]"
          >
            {displayError}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Huỷ
          </Button>
          <Button type="submit" disabled={busy} className="gap-2">
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {project ? "Lưu thay đổi" : "Tạo project"}
          </Button>
        </div>
      </form>
    </StudioDialog>
  );
}
