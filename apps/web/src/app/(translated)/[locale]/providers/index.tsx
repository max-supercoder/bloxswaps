'use client';

import { NextUIProvider } from '@nextui-org/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactScanInit } from '@web/src/components/ReactScanInit';
import { AuthProvider } from '@web/src/hooks/auth';
import { ProductsProvider } from '@web/src/hooks/products';
import { Locale } from '@web/src/i18n';
import { queryClient, trpc, trpcClient } from '@web/src/lib/trpc';
import { hydrate } from '@web/src/utls/hydrate';
import { AnimatePresence } from 'framer-motion';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

export interface ProvidersProps {
  children: React.ReactNode;
  locale: Locale;
  messages: AbstractIntlMessages;
}

// Dynamically import toast components to reduce bundle size
const ToastContainerNoSSR = dynamic(
  () => import('react-toastify').then((toastify) => toastify.ToastContainer),
  { ssr: false }
);

const bounce = dynamic(() => import('react-toastify').then((toastify) => toastify.Bounce));

export default function Providers({ children, locale, messages }: ProvidersProps) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    hydrate(); // Ensure hydrate is correctly implemented
  }, []);

  return (
    <>
      <ReactScanInit />

      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <NextIntlClientProvider
            locale={locale}
            messages={messages}
            timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
          >
            <NextUIProvider navigate={router.push}>
              <AuthProvider>
                <NextThemesProvider
                  disableTransitionOnChange
                  enableSystem
                  attribute="class"
                  defaultTheme="dark"
                >
                  <AnimatePresence mode="wait">
                    <ProductsProvider>
                      <main key={pathname} className="dark">
                        {children}
                      </main>
                    </ProductsProvider>
                  </AnimatePresence>
                </NextThemesProvider>
              </AuthProvider>
            </NextUIProvider>
          </NextIntlClientProvider>

          <ToastContainerNoSSR
            closeOnClick
            draggable
            pauseOnFocusLoss
            pauseOnHover
            autoClose={5000}
            hideProgressBar={false}
            newestOnTop={false}
            position="bottom-right"
            rtl={false}
            theme="light"
            transition={bounce}
          />
        </QueryClientProvider>
      </trpc.Provider>
    </>
  );
}
