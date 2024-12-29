import LocaleParams from '@web/src/@types/locale-params';
import Providers from '@web/src/app/(translated)/[locale]/providers';
import Analytics from '@web/src/components/analytics';
import Header from '@web/src/components/header';
import LayoutContent from '@web/src/components/LayoutSync';
import TransitionLayout from '@web/src/components/TransitionLayout';
import { Locale, locales } from '@web/src/i18n';
import generateSEO from '@web/src/utls/seo';
import clsx from 'clsx';
import { Metadata } from 'next';
import { Rubik } from 'next/font/google';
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

const rubik = Rubik({
    subsets: ['latin'],
    variable: '--font-rubik', // Define a CSS variable for the font
    display: 'swap',
});
function LayoutSync({ locale, children }: LayoutSyncProps) {
    const messages = useMessages();

    return (
        <Providers locale={locale} messages={messages}>
            <div className='bg-black/90 relative min-h-screen w-full'>
                <div className='relative h-full w-full'>
                    <Header />
                    <LayoutContent>{children}</LayoutContent>
                </div>
            </div>
        </Providers>
    );
}

export default async function GlobalLayout({
    children,
    params: { locale },
}: Props) {
    unstable_setRequestLocale(locale || 'en');

    const dir = locale === 'ar' ? 'rtl' : 'ltr';

    try {
        return (
            <html lang={locale} className={clsx(rubik.variable)}>
                <head>
                    <Analytics />
                    <meta charSet='utf-8' />
                    <meta name='viewport' content='width=device-width' />
                    <link
                        rel='apple-touch-icon'
                        sizes='180x180'
                        href='/favicon/apple-touch-icon.png'
                    />
                    <link
                        rel='icon'
                        type='image/png'
                        sizes='32x32'
                        href='/favicon/favicon-32x32.png'
                    />
                    <link
                        rel='icon'
                        type='image/png'
                        sizes='16x16'
                        href='/favicon/favicon-16x16.png'
                    />
                    <meta name='msapplication-TileColor' content='#000000' />
                    <meta name='theme-color' content='#000000' />
                </head>
                <body dir={dir}>
                    <LayoutSync locale={locale}>
                        <TransitionLayout>{children}</TransitionLayout>
                    </LayoutSync>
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
