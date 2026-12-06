import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface StudioDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  widthClass?: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function StudioDrawer({
  open,
  onOpenChange,
  title,
  description,
  icon,
  widthClass = "max-w-md sm:max-w-[480px]",
  footer,
  children,
}: StudioDrawerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="studio-drawer-backdrop fixed inset-0 z-40 bg-[var(--studio-backdrop)] backdrop-blur-[2px]" />
        <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex justify-end overflow-hidden">
          <DialogPrimitive.Popup
            className={cn(
              "studio-drawer-panel relative flex h-dvh w-full flex-col border-l border-border bg-card text-card-foreground shadow-[var(--studio-shadow-dialog)] outline-none",
              widthClass,
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="flex min-w-0 items-start gap-3.5">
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
                aria-label="Đóng ngăn kéo"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

            {footer && (
              <div className="shrink-0 border-t border-border bg-card px-6 py-4">{footer}</div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
