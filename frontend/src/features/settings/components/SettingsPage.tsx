import { useState, type FormEvent } from "react";
import {
  Check,
  CircleAlert,
  Cpu,
  FolderInput,
  FolderOutput,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useStudioBreadcrumbs } from "@/components/layout/studio-breadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { isApiError } from "@/lib/api";
import { settingsService } from "@/services/settings";
import type { AppSettings, AppSettingsChanges } from "@/services/settings";
import { cn } from "@/lib/utils";
import { SETTINGS_QUERY_KEYS, settingsQueryOptions } from "../queries/settings.queries";

function SettingsForm({ value }: { value: AppSettings }) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [inputDirectory, setInputDirectory] = useState(value.input_directory ?? "");
  const [outputDirectory, setOutputDirectory] = useState(value.output_directory);

  const normalizedSavedInput = value.input_directory ?? "";
  const isDirty =
    inputDirectory.trim() !== normalizedSavedInput ||
    outputDirectory.trim() !== value.output_directory;

  const saveSettings = useMutation({
    mutationFn: (changes: AppSettingsChanges) => settingsService.update(changes),
    onSuccess: async (updated) => {
      setInputDirectory(updated.input_directory ?? "");
      setOutputDirectory(updated.output_directory);
      await queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEYS.all });
      pushToast({
        tone: "success",
        title: "Đã lưu cài đặt",
        description: "Thư mục và cấu hình phần cứng đã được ghi an toàn vào máy.",
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Không lưu được cài đặt",
        description: isApiError(error) ? error.message : "Vui lòng kiểm tra lại đường dẫn.",
      });
    },
  });

  const inputErr = isApiError(saveSettings.error)
    ? saveSettings.error.getFieldError("input_directory")
    : null;
  const outputErr = isApiError(saveSettings.error)
    ? saveSettings.error.getFieldError("output_directory")
    : null;
  const generalErr =
    saveSettings.isError && !inputErr && !outputErr
      ? isApiError(saveSettings.error)
        ? saveSettings.error.message
        : "Đã xảy ra lỗi khi lưu cài đặt."
      : null;

  function handleReset() {
    setInputDirectory(value.input_directory ?? "");
    setOutputDirectory(value.output_directory);
    saveSettings.reset();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveSettings.mutate({
      input_directory: inputDirectory.trim() || null,
      output_directory: outputDirectory.trim(),
      default_profile: "cpu",
    });
  }

  return (
    <form className="w-full space-y-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <span className="flex size-10 items-center justify-center rounded-xl border border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]">
              <FolderInput className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Thư mục media trên máy</h2>
              <p className="text-xs text-muted-foreground">
                Đường dẫn tuyệt đối nằm trên máy đang chạy FastAPI backend.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="settings-input-dir" className="font-medium text-foreground">
                  Thư mục input
                </label>
                <span className="text-muted-foreground">Tuỳ chọn</span>
              </div>
              <Input
                id="settings-input-dir"
                value={inputDirectory}
                onChange={(event) => setInputDirectory(event.target.value)}
                placeholder="Ví dụ: D:\Videos\Input"
                maxLength={2000}
                className="font-mono text-xs"
                aria-invalid={Boolean(inputErr)}
              />
              {inputErr ? (
                <p role="alert" className="text-xs text-[var(--studio-danger-ink)]">
                  {inputErr}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Cho phép duyệt và nhập nhanh video (.mp4, .mov, .mkv) ngay trong tab Media.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-output-dir"
                className="block text-xs font-medium text-foreground"
              >
                Thư mục output
              </label>
              <div className="relative">
                <FolderOutput
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="settings-output-dir"
                  value={outputDirectory}
                  onChange={(event) => setOutputDirectory(event.target.value)}
                  placeholder="D:\Dubbing\exports"
                  maxLength={2000}
                  required
                  className="pl-9 font-mono text-xs"
                  aria-invalid={Boolean(outputErr)}
                />
              </div>
              {outputErr ? (
                <p role="alert" className="text-xs text-[var(--studio-danger-ink)]">
                  {outputErr}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Cần tồn tại và có quyền ghi. Các job đã tạo giữ nguyên thư mục output đã chốt lúc
                  xếp hàng.
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <span className="flex size-10 items-center justify-center rounded-xl border border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] text-[var(--studio-cyan-ink)]">
              <Cpu className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Thiết bị xử lý mặc định</h2>
              <p className="text-xs text-muted-foreground">
                Áp dụng làm mặc định khi tạo job mới (có thể ghi đè theo từng job).
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <label className="flex items-center gap-3.5 rounded-xl border border-[var(--studio-accent-border)] bg-accent/40 p-4">
              <input
                type="radio"
                name="default_profile"
                value="cpu"
                checked
                readOnly
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="flex size-4 shrink-0 items-center justify-center rounded-full border border-primary"
              >
                <span className="size-2 rounded-full bg-primary" />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm font-semibold text-foreground">CPU only</strong>
                <span className="block text-xs text-muted-foreground">
                  Chạy Faster-Whisper, dịch và VieNeu-TTS ONNX trên CPU của máy.
                </span>
              </span>
              <span className="rounded-full border border-[var(--studio-ok-border)] bg-[var(--studio-ok-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--studio-ok-ink)]">
                Sẵn sàng
              </span>
            </label>

            <label
              aria-disabled={!value.cuda_available}
              className={cn(
                "flex items-center gap-3.5 rounded-xl border border-border bg-[var(--studio-surface-inset)] p-4",
                !value.cuda_available && "opacity-70",
              )}
            >
              <input
                type="radio"
                name="default_profile"
                value="cuda_8gb"
                disabled={!value.cuda_available}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="flex size-4 shrink-0 items-center justify-center rounded-full border border-[var(--studio-border-strong)]"
              />
              <span className="min-w-0 flex-1">
                <strong className="block text-sm font-semibold text-foreground">
                  GPU NVIDIA · CUDA 8 GB
                </strong>
                <span className="block text-xs text-muted-foreground">
                  {value.cuda_reason || "Backend chưa cài đặt và xác minh runtime CUDA."}
                </span>
              </span>
              <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                Chưa khả dụng
              </span>
            </label>
          </div>
        </section>
      </div>

      {generalErr && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-4 py-3 text-sm text-[var(--studio-danger-ink)]"
        >
          <CircleAlert className="size-4 shrink-0" />
          <span>{generalErr}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-muted-foreground">
          {isDirty ? "Bạn có thay đổi chưa lưu." : "Đã đồng bộ với cấu hình local (settings.json)."}
        </span>
        <div className="flex items-center gap-2">
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={saveSettings.isPending}
              className="gap-1.5"
            >
              <RotateCcw className="size-4" />
              Đặt lại
            </Button>
          )}
          <Button type="submit" disabled={saveSettings.isPending || !isDirty} className="gap-2">
            {saveSettings.isPending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Check className="size-4" />
            )}
            Lưu cài đặt
          </Button>
        </div>
      </div>
    </form>
  );
}

export function SettingsPage() {
  useStudioBreadcrumbs([{ label: "Cài đặt" }]);
  const settingsQuery = useQuery(settingsQueryOptions());

  return (
    <div className="space-y-4">
      <header className="border-b border-border pb-3">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          Cài đặt hệ thống
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Cấu hình thư mục đọc/xuất trên máy backend và thiết bị xử lý mặc định.
        </p>
      </header>

      {settingsQuery.isPending && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2" aria-busy="true">
          <Skeleton className="h-60 w-full rounded-xl" />
          <Skeleton className="h-60 w-full rounded-xl" />
        </div>
      )}

      {settingsQuery.isError && (
        <div className="w-full rounded-xl border border-[var(--studio-danger-border)] bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">Không đọc được cài đặt</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isApiError(settingsQuery.error)
              ? settingsQuery.error.message
              : "Backend chưa phản hồi."}
          </p>
          <Button className="mt-4" onClick={() => void settingsQuery.refetch()}>
            Thử lại
          </Button>
        </div>
      )}

      {settingsQuery.isSuccess && (
        <SettingsForm key={settingsQuery.data.output_directory} value={settingsQuery.data} />
      )}
    </div>
  );
}
