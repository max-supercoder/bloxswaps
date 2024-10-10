'use client';

import { NextUIProvider } from '@nextui-org/react';
import { Locale } from '@web/src/i18n';
import { hydrate } from '@web/src/utls/hydrate';
import { useRouter } from 'next/navigation';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useEffect } from 'react';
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
    const router = useRouter();
    useEffect(() => {
        hydrate();
    }, []);
    return (
        <NextIntlClientProvider
            locale={locale}
            messages={messages}
            timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
        >
            <NextUIProvider navigate={router.push}>
                <NextThemesProvider
                    attribute='class'
                    defaultTheme='system'
                    enableSystem
                    disableTransitionOnChange
                >
                    {children}
                </NextThemesProvider>
            </NextUIProvider>
        </NextIntlClientProvider>
    );
}
