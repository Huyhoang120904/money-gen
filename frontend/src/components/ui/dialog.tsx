import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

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
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-40 bg-[var(--studio-backdrop)] backdrop-blur-[2px] transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0" />
        <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
          <DialogPrimitive.Popup
            className={cn(
              "relative w-full rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-[var(--studio-shadow-dialog)] transition-all duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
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
                  <DialogPrimitive.Title className="text-lg font-semibold tracking-tight text-foreground">
                    {title}
                  </DialogPrimitive.Title>
                  {description && (
                    <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                      {description}
                    </DialogPrimitive.Description>
                  )}
                </div>
              </div>
              <DialogPrimitive.Close
                aria-label="Đóng hộp thoại"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>
            <div className="mt-5">{children}</div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
