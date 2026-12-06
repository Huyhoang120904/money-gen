import { Suspense, type ReactNode } from "react";

export function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground"
          role="status"
        >
          Đang tải không gian làm việc…
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
