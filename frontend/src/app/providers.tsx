import type { PropsWithChildren } from "react";

import { QueryProvider } from "@/lib/query";

export function AppProviders({ children }: PropsWithChildren) {
  return <QueryProvider>{children}</QueryProvider>;
}
