'use client';

import { HeroUIProvider } from '@heroui/react';
import { hydrate, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactScanInit } from '@web/src/components/ReactScanInit';
import { Locale } from '@web/src/i18n/request';
import { AuthMiddleware } from '@web/src/middleware/auth';
import '@web/src/styles/toast.css';
import { AnimatePresence } from 'framer-motion';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import 'react-toastify/dist/ReactToastify.css';

export interface ProvidersProps {
  children: React.ReactNode;
  locale: Locale;
  messages: AbstractIntlMessages;
}

const ToastContainer = dynamic(() => import('react-toastify').then((mod) => mod.ToastContainer), {
  ssr: false,
});

const queryClient = new QueryClient();

export default function Providers({ children, locale, messages }: ProvidersProps) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    hydrate(queryClient, {
      onSuccess: () => {
        console.log('hydrated');
      },
    });
  }, []);

  return (
    <>
      <ReactScanInit />
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider
          locale={locale}
          messages={messages}
          timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
        >
          <HeroUIProvider navigate={router.push} reducedMotion="user">
            <AuthMiddleware>
              <NextThemesProvider
                disableTransitionOnChange
                enableSystem
                attribute="class"
                defaultTheme="dark"
              >
                <AnimatePresence mode="wait">
                  <main key={pathname}>{children}</main>
                </AnimatePresence>
              </NextThemesProvider>
            </AuthMiddleware>
          </HeroUIProvider>
        </NextIntlClientProvider>
      </QueryClientProvider>
      <ToastContainer
        closeOnClick
        draggable
        pauseOnFocusLoss
        pauseOnHover
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        position="bottom-right"
        rtl={locale === 'ar'}
        theme="dark"
      />
    </>
  );
}
