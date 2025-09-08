'use client';

import { HeroUIProvider, ToastProvider } from '@heroui/react';
import { hydrate, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { InitialAuthUser } from '@web/src/@types/auth';
import AuthHydrator from '@web/src/components/auth/AuthHydrator';
import { ReactScanInit } from '@web/src/components/core/ReactScanInit';
import { GoogleAnalytics } from 'nextjs-google-analytics';

import MicrosoftClarity from '@web/src/components/analytics/Clarity';
import LoginModal from '@web/src/components/ui/modals/LoginModal';
import { Locale } from '@web/src/i18n/request';
import { useAuthStore } from '@web/src/stores/auth';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useEffect, useMemo, useState } from 'react';

export interface ProvidersProps {
  children: React.ReactNode;
  locale: Locale;
  messages: AbstractIntlMessages;
  initialAuthUser?: InitialAuthUser | null;
}

export default function Providers({ children, locale, messages, initialAuthUser }: ProvidersProps) {
  const { isLoginModalOpen, closeLoginModal } = useAuthStore();
  const [isMobile, setIsMobile] = useState(false);

  // Memoize the QueryClient to prevent unnecessary re-creations
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
    []
  );

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();

    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    hydrate(queryClient, {
      onSuccess: () => {
        console.log('hydrated');
      },
    });
  }, [queryClient]);

  return (
    <>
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
          <HeroUIProvider reducedMotion={isMobile ? 'always' : 'user'}>
            {/* Hydrate auth store from server session */}
            <AuthHydrator user={initialAuthUser ?? null} />
            <ToastProvider
              placement="bottom-right"
              toastOffset={isMobile ? 69 : 0}
              toastProps={{
                classNames: {
                  closeButton:
                    'opacity-100 absolute right-4 top-1/2 -translate-y-1/2 !pointer-events-auto',
                  content: 'pr-2',
                },
                closeIcon: (
                  <svg
                    fill="none"
                    height="32"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    width="32"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                ),
                shouldShowTimeoutProgress: true,
              }}
            />
            <NextThemesProvider
              disableTransitionOnChange
              enableSystem
              attribute="class"
              defaultTheme="dark"
            >
              {children}
            </NextThemesProvider>
            <LoginModal isOpen={isLoginModalOpen} onClose={closeLoginModal} />
          </HeroUIProvider>
        </NextIntlClientProvider>
      </QueryClientProvider>
    </>
  );
}
