import { Dialog } from "@animate-ui/react/primitives/base-ui/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { STUDIO_EASE_EXIT, STUDIO_EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface StudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  maxWidthClass?: string;
  children: ReactNode;
}

export function StudioDialog({
  open,
  onOpenChange,
  title,
  description,
  icon,
  maxWidthClass = "max-w-lg",
  children,
}: StudioDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop
          transition={{ duration: 0.18, ease: STUDIO_EASE_OUT }}
          exitTransition={{ duration: 0.14, ease: STUDIO_EASE_EXIT }}
          className="fixed inset-0 z-40 bg-[var(--studio-backdrop)]"
        />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
          <Dialog.Popup
            transition={{ duration: 0.2, ease: STUDIO_EASE_OUT }}
            exitTransition={{ duration: 0.14, ease: STUDIO_EASE_EXIT }}
            className={cn(
              "relative w-full rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-[var(--studio-shadow-dialog)] outline-none",
              maxWidthClass,
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                {icon && (
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <Dialog.Title className="text-lg font-semibold tracking-tight text-foreground">
                    {title}
                  </Dialog.Title>
                  {description && (
                    <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                      {description}
                    </Dialog.Description>
                  )}
                </div>
              </div>
              <Dialog.Close
                aria-label="Đóng hộp thoại"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </Dialog.Close>
            </div>
            <div className="mt-5">{children}</div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
