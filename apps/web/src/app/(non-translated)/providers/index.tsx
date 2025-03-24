'use client';

import { HeroUIProvider } from '@heroui/react';
import { ReactScanInit } from '@web/src/components/ReactScanInit';
import { Locale } from '@web/src/i18n/request';
import { hydrate } from '@web/src/utils/hydrate';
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

//importing toast dynamically to reduce bundle size
const ToastContainerNoSSR = dynamic(
  () => {
    return import('react-toastify').then((toastify) => toastify.ToastContainer);
  },
  { ssr: false }
);

const bounce = dynamic(() => import('react-toastify').then((toastify) => toastify.Bounce));

export default function Providers({ children, locale, messages }: ProvidersProps) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    hydrate();
  }, []);

  return (
    <>
      <ReactScanInit />
      <NextIntlClientProvider
        locale={locale}
        messages={messages}
        timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
      >
        <HeroUIProvider navigate={router.push}>
          <NextThemesProvider
            disableTransitionOnChange
            enableSystem
            attribute="class"
            defaultTheme="system"
          >
            <AnimatePresence mode="wait">
              <div key={pathname}>{children}</div>
            </AnimatePresence>
          </NextThemesProvider>
        </HeroUIProvider>
      </NextIntlClientProvider>
      <ToastContainerNoSSR
        closeOnClick
        draggable
        pauseOnFocusLoss
        pauseOnHover
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        position="top-right"
        rtl={false}
        theme="light"
        transition={bounce}
      />
    </>
  );
}
