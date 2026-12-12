import { useCallback, type PropsWithChildren } from "react";
import { Toast } from "@animate-ui/react/primitives/base-ui/toast";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";

import { STUDIO_EASE_EXIT, STUDIO_EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ToastContext, type ToastInput, type ToastTone } from "./toast-context";

function ToastIcon({ tone }: { tone: string | undefined }) {
  if (tone === "success") {
    return (
      <CheckCircle2 className="size-4 shrink-0 text-[var(--studio-ok-ink)]" aria-hidden="true" />
    );
  }
  if (tone === "error") {
    return (
      <CircleAlert className="size-4 shrink-0 text-[var(--studio-danger-ink)]" aria-hidden="true" />
    );
  }
  return <Info className="size-4 shrink-0 text-[var(--studio-cyan-ink)]" aria-hidden="true" />;
}

function ToastViewportList() {
  const { toasts } = Toast.useToastManager();

  return (
    <Toast.Portal>
      <Toast.Viewport
        aria-label="Thông báo hệ thống"
        className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 outline-none"
      >
        {toasts.map((toast) => {
          const tone = (toast.type as ToastTone | undefined) ?? "info";
          return (
            <Toast.Root
              key={toast.id}
              toast={toast}
              swipeDirection={["right", "down"]}
              transition={{ duration: 0.22, ease: STUDIO_EASE_OUT }}
              exitTransition={{ duration: 0.16, ease: STUDIO_EASE_EXIT }}
              className={cn(
                "relative overflow-hidden rounded-xl border bg-popover p-3.5 text-sm text-popover-foreground shadow-[var(--studio-shadow-float)] select-none",
                tone === "success" && "border-[var(--studio-ok-border)]",
                tone === "error" && "border-[var(--studio-danger-border)]",
                tone === "info" && "border-border",
              )}
            >
              <Toast.Content className="flex items-start gap-3">
                <div data-slot="toast-icon" className="mt-0.5 shrink-0">
                  <ToastIcon tone={tone} />
                </div>
                <div className="min-w-0 flex-1">
                  {toast.title && (
                    <Toast.Title className="font-medium text-foreground">{toast.title}</Toast.Title>
                  )}
                  {toast.description && (
                    <Toast.Description className="mt-0.5 text-xs text-muted-foreground">
                      {toast.description}
                    </Toast.Description>
                  )}
                </div>
                <Toast.Close
                  aria-label="Đóng thông báo"
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </Toast.Close>
              </Toast.Content>
            </Toast.Root>
          );
        })}
      </Toast.Viewport>
    </Toast.Portal>
  );
}

function ToastBridge({ children }: PropsWithChildren) {
  const manager = Toast.useToastManager();

  const pushToast = useCallback(
    ({ title, description, tone = "info", durationMs = 4200 }: ToastInput) => {
      manager.add({
        title,
        description,
        type: tone,
        timeout: durationMs,
      });
    },
    [manager],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <ToastViewportList />
    </ToastContext.Provider>
  );
}

export function ToastProvider({ children }: PropsWithChildren) {
  return (
    <Toast.Provider timeout={4200} limit={4} progressBar>
      <ToastBridge>{children}</ToastBridge>
    </Toast.Provider>
  );
}
