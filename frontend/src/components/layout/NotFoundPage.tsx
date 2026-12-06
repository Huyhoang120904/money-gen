import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router";

import { StudioShell } from "@/components/layout/StudioShell";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function NotFoundPage() {
  return (
    <StudioShell breadcrumbs={[{ label: "Không tìm thấy trang" }]}>
      <section className="mx-auto my-12 flex max-w-lg flex-col items-center rounded-2xl border border-border bg-card p-8 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl border border-[var(--studio-accent-border)] bg-accent text-[var(--studio-accent-text)]">
          <Compass className="size-6" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
          Đường dẫn không tồn tại
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Trang bạn đang mở có thể đã được chuyển hoặc đường dẫn project không hợp lệ.
        </p>
        <Link to="/" className={cn(buttonVariants({ size: "lg" }), "mt-6 gap-2")}>
          <ArrowLeft className="size-4" />
          Quay về Tổng quan
        </Link>
      </section>
    </StudioShell>
  );
}
