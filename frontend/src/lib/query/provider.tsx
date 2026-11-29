import type { PropsWithChildren } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { queryClient as defaultQueryClient } from "@/lib/query/query-client";

export interface QueryProviderProps extends PropsWithChildren {
  client?: QueryClient;
}

export function QueryProvider({ children, client = defaultQueryClient }: QueryProviderProps) {
  return (
    <QueryClientProvider client={client}>
      {children}
      {import.meta.env.DEV ? (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
      ) : null}
    </QueryClientProvider>
  );
}
