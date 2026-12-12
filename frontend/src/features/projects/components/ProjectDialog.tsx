import { useState, type FormEvent } from "react";
import { FolderPlus, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { StudioDrawer } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { isApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ProcessingMode } from "@/services/profiles";
import type { Project } from "@/services/projects";
import type { CreateProjectWithStarterInput } from "../types";

const STARTER_MODE_OPTIONS: ReadonlyArray<{
  value: ProcessingMode | null;
  label: string;
  hint: string;
}> = [
  { value: "both", label: "Sub + Dub", hint: "Phụ đề & Lồng tiếng" },
  { value: "sub", label: "Chỉ phụ đề", hint: "SRT / ASS song ngữ" },
  { value: "dub", label: "Chỉ lồng tiếng", hint: "Giọng đọc VieNeu-TTS" },
  { value: null, label: "Tạo sau", hint: "Không tạo profile ngay" },
];

interface ProjectDialogProps {
  open: boolean;
  formKey?: string;
  project?: Project;
  busy: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (value: CreateProjectWithStarterInput) => void;
}

interface ProjectFormBodyProps {
  formId: string;
  project?: Project;
  error: unknown;
  onSubmit: (value: CreateProjectWithStarterInput) => void;
}

function ProjectFormBody({ formId, project, error, onSubmit }: ProjectFormBodyProps) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [starterProfileMode, setStarterProfileMode] = useState<ProcessingMode | null>("both");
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
    if (project) {
      onSubmit({ name: cleanedName, description: cleanedDesc || null });
    } else {
      onSubmit({
        name: cleanedName,
        description: cleanedDesc || null,
        starterProfileMode,
      });
    }
  }

  return (
    <form id={formId} className="space-y-5" onSubmit={handleSubmit}>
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
          rows={4}
        />
      </div>

      {!project && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">Profile xử lý mặc định</span>
            <span className="text-muted-foreground">Tự tạo sẵn khi khởi tạo</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {STARTER_MODE_OPTIONS.map((option) => {
              const selected = starterProfileMode === option.value;
              return (
                <button
                  key={option.value ?? "none"}
                  type="button"
                  onClick={() => setStarterProfileMode(option.value)}
                  aria-pressed={selected}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left transition-colors",
                    selected
                      ? "border-[var(--studio-accent-border)] bg-accent text-accent-foreground"
                      : "border-border bg-[var(--studio-surface-inset)] text-muted-foreground hover:border-[var(--studio-border-strong)] hover:text-foreground",
                  )}
                >
                  <span className="block text-xs font-semibold leading-tight">{option.label}</span>
                  <span className="mt-0.5 block text-xs opacity-75">{option.hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {displayError && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-3 py-2 text-xs text-[var(--studio-danger-ink)]"
        >
          {displayError}
        </p>
      )}
    </form>
  );
}

export function ProjectDialog({
  open,
  formKey,
  project,
  busy,
  error,
  onClose,
  onSubmit,
}: ProjectDialogProps) {
  const formId = "project-drawer-form";

  return (
    <StudioDrawer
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
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Huỷ
          </Button>
          <Button type="submit" form={formId} disabled={busy} className="gap-2">
            {busy && <LoaderCircle className="size-4 animate-spin" />}
            {project ? "Lưu thay đổi" : "Tạo project"}
          </Button>
        </div>
      }
    >
      <ProjectFormBody
        key={formKey ?? project?.id ?? "new"}
        formId={formId}
        project={project}
        error={error}
        onSubmit={onSubmit}
      />
    </StudioDrawer>
  );
}
