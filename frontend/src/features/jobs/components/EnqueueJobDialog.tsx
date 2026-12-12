import { useState, type FormEvent } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { StudioDrawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast-context";
import { projectProfilesQueryOptions } from "@/features/profiles";
import { DASHBOARD_QUERY_KEYS, PROJECT_QUERY_KEYS } from "@/features/projects";
import { isApiError } from "@/lib/api";
import { jobsService, type HardwareProfile } from "@/services/jobs";
import type { MediaItem } from "@/services/media";
import { JOB_QUERY_KEYS } from "../queries/jobs.queries";

interface EnqueueJobDialogProps {
  open: boolean;
  formKey?: string;
  projectId: string;
  mediaItems: MediaItem[];
  initialMediaId?: string;
  onClose: () => void;
}

export function EnqueueJobDialog({
  open,
  formKey,
  projectId,
  mediaItems,
  initialMediaId,
  onClose,
}: EnqueueJobDialogProps) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const profilesQuery = useQuery(projectProfilesQueryOptions(projectId, false));

  const [selectedMediaId, setSelectedMediaId] = useState(initialMediaId || mediaItems[0]?.id || "");
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [hardware, setHardware] = useState<HardwareProfile>("cpu");

  const resolvedMediaId = selectedMediaId || initialMediaId || mediaItems[0]?.id || "";
  const activeProfiles = profilesQuery.data ?? [];
  const defaultProfile = activeProfiles.find((p) => p.is_default) ?? activeProfiles[0];
  const resolvedProfileId = selectedProfileId || defaultProfile?.id || "";

  const enqueueMutation = useMutation({
    mutationFn: () =>
      jobsService.create(projectId, resolvedMediaId, {
        processing_profile_id: resolvedProfileId || null,
        profile: hardware,
      }),
    onSuccess: async (job) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: JOB_QUERY_KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ["media", projectId] }),
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.detail(projectId) }),
        queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.lists() }),
        queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all }),
      ]);
      onClose();
      pushToast({
        tone: "success",
        title: `Đã xếp hàng Job #${job.id}`,
        description: `Mode ${job.mode.toUpperCase()} · Thiết bị ${job.profile}`,
      });
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resolvedMediaId) return;
    enqueueMutation.mutate();
  }

  const formId = "enqueue-job-drawer-form";

  return (
    <StudioDrawer
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Xếp hàng job mới"
      description="Chốt cấu hình profile, thiết bị và thư mục output hiện tại vào snapshot của job."
      icon={<Play className="size-5" />}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={enqueueMutation.isPending}
          >
            Huỷ
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={enqueueMutation.isPending || !resolvedMediaId || activeProfiles.length === 0}
            className="gap-2"
          >
            {enqueueMutation.isPending && <LoaderCircle className="size-4 animate-spin" />}
            Đưa vào hàng đợi
          </Button>
        </div>
      }
    >
      <form
        key={formKey ?? initialMediaId ?? "job"}
        id={formId}
        className="space-y-4"
        onSubmit={handleSubmit}
      >
        <div className="space-y-1.5">
          <label htmlFor="job-media-select" className="block text-xs font-medium text-foreground">
            Video nguồn
          </label>
          <select
            id="job-media-select"
            value={resolvedMediaId}
            onChange={(event) => setSelectedMediaId(event.target.value)}
            required
            className="flex h-10 w-full rounded-lg border border-input bg-[var(--studio-surface-inset)] px-3 text-sm text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            {mediaItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-profile-select" className="block text-xs font-medium text-foreground">
            Profile xử lý
          </label>
          <select
            id="job-profile-select"
            value={resolvedProfileId}
            onChange={(event) => setSelectedProfileId(event.target.value)}
            disabled={activeProfiles.length === 0}
            className="flex h-10 w-full rounded-lg border border-input bg-[var(--studio-surface-inset)] px-3 text-sm text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60"
          >
            {activeProfiles.length === 0 ? (
              <option value="">Chưa có profile nào — hãy tạo ở tab Profiles</option>
            ) : (
              activeProfiles.map((prof) => (
                <option key={prof.id} value={prof.id}>
                  {prof.name} ({prof.mode}){prof.is_default ? " · Mặc định" : ""}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-foreground">Profile phần cứng</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={hardware === "cpu"}
              onClick={() => setHardware("cpu")}
              className={
                hardware === "cpu"
                  ? "rounded-lg border border-[var(--studio-accent-border)] bg-accent px-3 py-2 text-left text-xs font-semibold text-accent-foreground"
                  : "rounded-lg border border-border bg-[var(--studio-surface-inset)] px-3 py-2 text-left text-xs text-muted-foreground"
              }
            >
              CPU only (Mặc định)
            </button>
            <button
              type="button"
              disabled
              className="rounded-lg border border-border bg-[var(--studio-surface-inset)] px-3 py-2 text-left text-xs text-muted-foreground opacity-55"
              title="CUDA runtime chưa được kích hoạt"
            >
              CUDA 8 GB (Chưa sẵn sàng)
            </button>
          </div>
        </div>

        {enqueueMutation.isError && (
          <p
            role="alert"
            className="rounded-lg border border-[var(--studio-danger-border)] bg-[var(--studio-danger-bg)] px-3 py-2 text-xs text-[var(--studio-danger-ink)]"
          >
            {isApiError(enqueueMutation.error)
              ? enqueueMutation.error.message
              : "Không thể xếp hàng job."}
          </p>
        )}
      </form>
    </StudioDrawer>
  );
}
