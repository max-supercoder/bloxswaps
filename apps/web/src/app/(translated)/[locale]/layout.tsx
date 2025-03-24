import LocaleParams from '@web/src/@types/locale-params';
import Providers from '@web/src/app/(translated)/[locale]/providers';
import Analytics from '@web/src/components/analytics';
import Header from '@web/src/components/header';
import LayoutContent from '@web/src/components/LayoutSync';
import { routing } from '@web/src/i18n/routing';
import generateSEO from '@web/src/utls/seo';
import clsx from 'clsx';
import { Metadata } from 'next';
import { Locale, useMessages } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Rubik } from 'next/font/google';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import '@web/src/styles/globals.css';
import 'tippy.js/dist/tippy.css';

// Use any for children type to bypass compatibility issues in Next.js 15
export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const { locale } = params;

  const t = await getTranslations({ locale });
  return generateSEO({
    title: t('PAGES.SEO.DEFAULT.TITLE'),
    description: t('PAGES.SEO.DEFAULT.DESC'),
  });
}

export function generateStaticParams() {
  return routing.locales.map((locale: Locale) => ({ locale }));
}
interface ErrorLayoutSyncProps {
  locale: any;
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
  locale: any;
  children: any; // Use any to bypass ReactNode compatibility issues
}

const rubik = Rubik({
  subsets: ['latin'],
  variable: '--font-rubik',
  display: 'swap',
});
function LayoutSync({ locale, children }: LayoutSyncProps) {
  const messages = useMessages();

  return (
    <Providers locale={locale} messages={messages}>
      <div className="bg-black/90 relative h-screen w-full">
        <div className="relative h-full w-full">
          <Header />
          <LayoutContent>{children}</LayoutContent>
        </div>
      </div>
    </Providers>
  );
}

function isValidLocale(locale: string): locale is Locale {
  return routing.locales.includes(locale as any);
}

// Use any type for children and params
export default async function Layout({
  children,
  params,
}: {
  children: any;
  params: Promise<{ locale: string }>;
}) {
  const resolvedParams = await params;
  const locale = resolvedParams.locale;

  if (!isValidLocale(locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  try {
    return (
      <html
        suppressHydrationWarning
        className={clsx(rubik.variable, 'font-sans', 'dark', 'subpixel-antialiased')}
        lang={locale}
      >
        <head>
          <Analytics />
          <meta charSet="utf-8" />
          <meta content="width=device-width" name="viewport" />
          <link href="/favicon/apple-touch-icon.png" rel="apple-touch-icon" sizes="180x180" />
          <link href="/favicon/favicon-32x32.png" rel="icon" sizes="32x32" type="image/png" />
          <link href="/favicon/favicon-16x16.png" rel="icon" sizes="16x16" type="image/png" />
          <meta content="#000000" name="msapplication-TileColor" />
          <meta content="#000000" name="theme-color" />
        </head>
        <body dir={dir}>
          <LayoutSync locale={locale}>{children}</LayoutSync>
          <div className="absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar">
            <div className="absolute inset-0 h-fit w-fit" id="portal-root" />
          </div>
        </body>
      </html>
    );
  } catch (e) {
    return (
      <html lang={locale}>
        <Suspense>
          <ErrorLayoutSync
            error={{
              name: 'Something went wrong',
              message: e?.toString() ?? '',
            }}
            locale={locale}
          />
        </Suspense>
      </html>
    );
  }
}
