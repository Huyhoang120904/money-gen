import type { PropsWithChildren } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { QueryProvider } from "@/lib/query";
import { ThemeProvider } from "@/lib/theme/theme-provider";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>{children}</ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
