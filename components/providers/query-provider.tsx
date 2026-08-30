"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  // Created once per browser session via useState's lazy initializer, not
  // on every render — a fresh QueryClient per render would defeat caching
  // entirely (every component would look like a first mount).
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Data is "fresh enough" for a while so navigating between
            // pages doesn't refire a query that literally just ran.
            staleTime: 15_000,
            refetchOnWindowFocus: true,
          },
        },
      })
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
