'use client';

import { NextUIProvider } from '@nextui-org/react';
import { ReactScanInit } from '@web/src/components/ReactScanInit';
import { AuthProvider } from '@web/src/hooks/auth';
import { Locale } from '@web/src/i18n';
import { hydrate } from '@web/src/utls/hydrate';
import { AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { AbstractIntlMessages, NextIntlClientProvider } from 'next-intl';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { useEffect } from 'react';

export interface ProvidersProps {
    children: React.ReactNode;
    locale: Locale;
    messages: AbstractIntlMessages;
}

//importing toast dynamically to reduce bundle size 
const ToastContainerNoSSR = dynamic(
    () => {
        return import('react-toastify').then(
            (toastify) => toastify.ToastContainer,
        );
    },
    { ssr: false },
);

const bounce = dynamic(() => import('react-toastify').then((toastify) => toastify.Bounce));

export default function Providers({
    children,
    locale,
    messages,
}: ProvidersProps) {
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
                <NextUIProvider navigate={router.push}>
                    <AuthProvider>
                        <NextThemesProvider
                            attribute='class'
                            defaultTheme='system'
                            enableSystem
                            disableTransitionOnChange
                        >
                            <AnimatePresence mode="wait">
                                <div key={pathname}>
                                    {children}
                                </div>
                            </AnimatePresence>
                        </NextThemesProvider>
                    </AuthProvider>
                </NextUIProvider>
            </NextIntlClientProvider>
            <ToastContainerNoSSR
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="light"
                transition={bounce}
            />
        </>
    );
}
