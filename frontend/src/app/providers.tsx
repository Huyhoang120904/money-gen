import type { PropsWithChildren } from "react";
import { MotionConfig } from "motion/react";

import { ToastProvider } from "@/components/ui/toast";
import { STUDIO_NORMAL } from "@/lib/motion";
import { QueryProvider } from "@/lib/query";
import { ThemeProvider } from "@/lib/theme/theme-provider";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <MotionConfig reducedMotion="user" transition={STUDIO_NORMAL}>
      <ThemeProvider>
        <QueryProvider>
          <ToastProvider>{children}</ToastProvider>
        </QueryProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
