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

// The server builds a throwaway per request; the browser reuses one across remounts
const getQueryClient = () => {
  if (typeof window === "undefined") return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
};

export default function Providers({ children }: { children: ReactNode }) {
  return (
    // motion writes inline styles that the reduced-motion block in globals.css cannot reach
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={getQueryClient()}>
        {children}
      </QueryClientProvider>
    </MotionConfig>
  );
}
