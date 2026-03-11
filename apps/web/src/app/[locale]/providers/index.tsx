"use client";

import { HeroUIProvider, ToastProvider } from "@heroui/react";
import { IconContext, XIcon } from "@phosphor-icons/react";
import {
  hydrate,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import MicrosoftClarity from "@web/src/components/analytics/Clarity";
import { ReactScanInit } from "@web/src/components/core/ReactScanInit";
import CrispChat from "@web/src/components/layout/Crisp";
import LocalizedToasts from "@web/src/components/layout/LocalizedToasts";
import type { Locale } from "@web/src/i18n/request";
import dynamic from "next/dynamic";
import { type AbstractIntlMessages, NextIntlClientProvider } from "next-intl";
import { GoogleAnalytics } from "nextjs-google-analytics";
import { useEffect, useMemo, useState } from "react";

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
  const [isMobile, setIsMobile] = useState(false);

  // Memoize the QueryClient to prevent unnecessary re-creations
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
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();

    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    hydrate(queryClient, {});
  }, [queryClient]);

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
            <HeroUIProvider reducedMotion={isMobile ? "always" : "user"}>
              <ToastProvider
                placement="bottom-right"
                toastOffset={isMobile ? 69 : 0}
                toastProps={{
                  classNames: {
                    closeButton:
                      "opacity-100 absolute right-4 top-1/2 -translate-y-1/2 !pointer-events-auto",
                    content: "pr-2",
                  },
                  closeIcon: <XIcon className="h-7 w-7" weight="duotone" />,
                  shouldShowTimeoutProgress: true,
                }}
              />
              <LocalizedToasts />
              {children}
              <LoginModalNoSSR />
            </HeroUIProvider>
          </IconContext.Provider>
        </NextIntlClientProvider>
      </QueryClientProvider>
    </>
  );
}
