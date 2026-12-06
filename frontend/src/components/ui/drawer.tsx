import { Drawer } from "@animate-ui/react/primitives/base-ui/drawer";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { STUDIO_EASE_EXIT, STUDIO_EASE_OUT } from "@/lib/motion";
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
    <Drawer.Root open={open} onOpenChange={onOpenChange} swipeDirection="right">
      <Drawer.Portal>
        <Drawer.Backdrop
          transition={{ duration: 0.24, ease: STUDIO_EASE_OUT }}
          exitTransition={{ duration: 0.17, ease: STUDIO_EASE_EXIT }}
          className="fixed inset-0 z-40 bg-[var(--studio-backdrop)]"
        />
        <Drawer.Viewport className="fixed inset-0 z-50 flex justify-end overflow-hidden">
          <Drawer.Popup
            transition={{ duration: 0.24, ease: STUDIO_EASE_OUT }}
            exitTransition={{ duration: 0.17, ease: STUDIO_EASE_EXIT }}
            className={cn(
              "relative flex h-dvh w-full flex-col border-l border-border bg-card text-card-foreground shadow-[var(--studio-shadow-dialog)] outline-none",
              widthClass,
            )}
          >
            <Drawer.Content className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
                <div className="flex min-w-0 items-start gap-3.5">
                  {icon && (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]">
                      {icon}
                    </div>
                  )}
                  <div className="min-w-0">
                    <Drawer.Title className="text-lg font-semibold tracking-tight text-foreground">
                      {title}
                    </Drawer.Title>
                    {description && (
                      <Drawer.Description className="mt-1 text-sm text-muted-foreground">
                        {description}
                      </Drawer.Description>
                    )}
                  </div>
                </div>
                <Drawer.Close
                  aria-label="Đóng ngăn kéo"
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </Drawer.Close>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

              {footer && (
                <div className="shrink-0 border-t border-border bg-card px-6 py-4">{footer}</div>
              )}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
