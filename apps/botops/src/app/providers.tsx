"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  });

let browserQueryClient: QueryClient | undefined;

// The server builds a throwaway client per request; the browser reuses one so a remount does not
// throw the cache away.
const getQueryClient = () => {
  if (typeof window === "undefined") return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
};

export default function Providers({ children }: { children: ReactNode }) {
  return (
    // motion drives opacity and transform as inline styles, which the prefers-reduced-motion block
    // in globals.css cannot reach — MotionConfig is the only thing that hands it the OS setting.
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={getQueryClient()}>
        {children}
      </QueryClientProvider>
    </MotionConfig>
  );
}
