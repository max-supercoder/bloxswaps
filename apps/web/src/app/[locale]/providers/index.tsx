"use client";

import { Toast } from "@heroui/react";
import { IconContext } from "@phosphor-icons/react";
import {
  hydrate,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import MicrosoftClarity from "@web/src/components/analytics/Clarity";
import { ReactScanInit } from "@web/src/components/core/ReactScanInit";
import CrispChat from "@web/src/components/layout/Crisp";
import LocalizedToasts from "@web/src/components/layout/LocalizedToasts";
import { initRealtime } from "@web/src/stores/realtime";
import dynamic from "next/dynamic";
import {
  type AbstractIntlMessages,
  type Locale,
  NextIntlClientProvider,
} from "next-intl";
import { GoogleAnalytics } from "nextjs-google-analytics";
import { useEffect, useMemo } from "react";

const LoginModalNoSSR = dynamic(
  () => import("@web/src/components/ui/modals/LoginModal"),
  {
    ssr: false,
  },
);

export interface ProvidersProps {
  children: React.ReactNode;
  locale: Locale;
  messages: AbstractIntlMessages;
}

export default function Providers({
  children,
  locale,
  messages,
}: ProvidersProps) {
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: false,
          },
        },
      }),
    [],
  );

  useEffect(() => {
    hydrate(queryClient, {});
  }, [queryClient]);

  // Open all SSE streams once on page load. Idempotent — the store guards
  // against re-init (StrictMode double-invoke, re-renders).
  useEffect(() => {
    initRealtime();
  }, []);

  return (
    <>
      <CrispChat />
      <ReactScanInit />
      <MicrosoftClarity />
      <GoogleAnalytics
        trackPageViews
        gaMeasurementId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}
        strategy="lazyOnload"
      />
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider
          locale={locale}
          messages={messages}
          timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
        >
          <IconContext.Provider value={{ weight: "duotone" }}>
            <Toast.Provider placement="bottom end" />
            <LocalizedToasts />
            {children}
            <LoginModalNoSSR />
          </IconContext.Provider>
        </NextIntlClientProvider>
      </QueryClientProvider>
    </>
  );
}
