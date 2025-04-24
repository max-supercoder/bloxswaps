'use client';

import { HeroUIProvider } from '@heroui/react';
import { ToastProvider } from '@heroui/toast';
import { ReactScanInit } from '@web/src/components/core/ReactScanInit';
import { Locale } from '@web/src/i18n/request';
import { hydrate } from '@web/src/utils/hydrate';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useEffect } from 'react';

export interface ProvidersProps {
  children: React.ReactNode;
  locale: Locale;
  messages: AbstractIntlMessages;
}

export default function Providers({ children, locale, messages }: ProvidersProps) {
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
        <HeroUIProvider>
          <ToastProvider
            toastProps={{
              shouldShowTimeoutProgress: true,
            }}
          />
          <NextThemesProvider
            disableTransitionOnChange
            enableSystem
            attribute="class"
            defaultTheme="system"
          >
            {children}
          </NextThemesProvider>
        </HeroUIProvider>
      </NextIntlClientProvider>
    </>
  );
}
