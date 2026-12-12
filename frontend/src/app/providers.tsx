import type { PropsWithChildren } from "react";
import { AnimateUIProvider } from "@animate-ui/react/provider";

import { ToastProvider } from "@/components/ui/toast";
import { QueryProvider } from "@/lib/query";
import { ThemeProvider } from "@/lib/theme/theme-provider";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <AnimateUIProvider reducedMotion="user" tempo={1}>
      <ThemeProvider>
        <QueryProvider>
          <ToastProvider>{children}</ToastProvider>
        </QueryProvider>
      </ThemeProvider>
    </AnimateUIProvider>
  );
}
