import { useCallback, useRef, useState, type PropsWithChildren } from "react";
import { CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { STUDIO_EXIT, STUDIO_NORMAL } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { ToastContext, type ToastInput, type ToastTone } from "./toast-context";

interface ToastEntry extends Required<Pick<ToastInput, "title" | "tone">> {
  id: string;
  description?: string;
}

function ToastIcon({ tone }: { tone: ToastTone }) {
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

export function ToastProvider({ children }: PropsWithChildren) {
  const [items, setItems] = useState<ToastEntry[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, tone = "info", durationMs = 4200 }: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setItems((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      const timer = window.setTimeout(() => dismiss(id), durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Thông báo hệ thống"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, x: 24, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1, transition: STUDIO_NORMAL }}
              exit={{ opacity: 0, x: 20, scale: 0.98, transition: STUDIO_EXIT }}
              role={item.tone === "error" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-xl border bg-popover p-3.5 text-sm text-popover-foreground shadow-[var(--studio-shadow-float)]",
                item.tone === "success" && "border-[var(--studio-ok-border)]",
                item.tone === "error" && "border-[var(--studio-danger-border)]",
                item.tone === "info" && "border-border",
              )}
            >
              <div className="mt-0.5">
                <ToastIcon tone={item.tone} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Đóng thông báo"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
