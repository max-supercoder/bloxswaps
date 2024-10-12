import LocaleParams from '@web/src/@types/locale-params';
import Analytics from '@web/src/components/analytics';
import Footer from '@web/src/components/footer/index';
import Header from '@web/src/components/header';
import Providers from '@web/src/components/providers';
import ToastWrapper from '@web/src/components/toasts';
import { Locale, locales } from '@web/src/i18n';
import generateSEO from '@web/src/utls/seo';
import { Metadata } from 'next';
import { useMessages } from 'next-intl';
import { getTranslations, unstable_setRequestLocale } from 'next-intl/server';
import { ReactNode, Suspense } from 'react';

import '@web/src/styles/globals.css';
import 'tippy.js/dist/tippy.css';

interface Props extends LocaleParams {
    children?: ReactNode;
}

export async function generateMetadata({
    params: { locale },
}: LocaleParams): Promise<Metadata> {
    const t = await getTranslations({ locale });
    return generateSEO({
        title: t('PAGES.SEO.DEFAULT.TITLE'),
        description: t('PAGES.SEO.DEFAULT.DESC'),
    });
}

export const generateStaticParams = async () =>
    locales.map((locale) => ({ locale }));

interface ErrorLayoutSyncProps {
    locale: Locale;
    error?: Error & { digest?: string };
}

function ErrorLayoutSync({ locale, error }: ErrorLayoutSyncProps) {
    const messages = useMessages();

    return (
        <Providers locale={locale} messages={messages}>
            <p>{error?.message}</p>
        </Providers>
    );
}

interface LayoutSyncProps {
    locale: Locale;
    children: ReactNode;
}

function LayoutSync({ locale, children }: LayoutSyncProps) {
    const messages = useMessages();

    return (
        <Providers locale={locale} messages={messages}>
            <div className='bg-brand-background/70 relative min-h-screen w-full'>
                <div className='relative h-full w-full'>
                    <Header />
                    <div id='bodyContainer' className='h-full w-full pt-[40px] md:pt-[60px] relative z-10'>
                        {children}
                    </div>
                    <Footer />
                    <ToastWrapper />
                </div>
            </div>
        </Providers>
    );
}

export default async function GlobalLayout({
    children,
    params: { locale },
}: Props) {
    unstable_setRequestLocale(locale);

    const dir = locale === 'ar' ? 'rtl' : 'ltr';

    try {
        return (
            <html lang={locale}>
                <head>
                    <Analytics />
                    <meta charSet='utf-8' />
                    <meta name='viewport' content='width=device-width' />
                    <link
                        rel='apple-touch-icon'
                        sizes='180x180'
                        href='/apple-touch-icon.png'
                    />
                    <link
                        rel='icon'
                        type='image/png'
                        sizes='32x32'
                        href='/favicon.png'
                    />
                    <link
                        rel='icon'
                        type='image/png'
                        sizes='16x16'
                        href='/favicon.png'
                    />
                    <meta name='msapplication-TileColor' content='#000000' />
                    <meta name='theme-color' content='#000000' />
                </head>
                <body dir={dir}>
                    <LayoutSync locale={locale}>{children}</LayoutSync>
                    <ToastWrapper />
                    <div className='absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar'>
                        <div
                            id='portal-root'
                            className='absolute inset-0 h-fit w-fit'
                        ></div>
                    </div>
                </body>
            </html>
        );
    } catch (e) {
        return (
            <html lang={locale}>
                <Suspense>
                    <ErrorLayoutSync
                        locale={locale}
                        error={{
                            name: 'Something went wrong',
                            message: e?.toString() ?? '',
                        }}
                    />
                </Suspense>
            </html>
        );
    }
}
