import LocaleParams from '@web/src/@types/locale-params';
import Providers from '@web/src/app/(translated)/[locale]/providers';
import Header from '@web/src/components/layout/header';
import { Locale } from '@web/src/i18n/request';
import { routing } from '@web/src/i18n/routing';
import generateSEO from '@web/src/utils/seo';
import { Metadata } from 'next';
import { useMessages } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Rubik } from 'next/font/google';
import { notFound } from 'next/navigation';

import { cn } from '@heroui/theme';
import Footer from '@web/src/components/layout/footer';
import '@web/src/styles/globals.css';
import 'tippy.js/dist/tippy.css';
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
  locale: Locale;
  error?: Error & { digest?: string };
}

function ErrorLayoutSync({ locale, error }: ErrorLayoutSyncProps) {
  const messages = useMessages();

  return (
    <Providers locale={locale as Locale} messages={messages}>
      <p>{error?.message}</p>
    </Providers>
  );
}

interface LayoutSyncProps {
  locale: Locale;
  children: React.ReactNode;
}

const rubik = Rubik({
  subsets: ['latin'],
  variable: '--font-rubik',
  display: 'swap',
  preload: true,
});

function LayoutSync({ locale, children }: LayoutSyncProps) {
  const messages = useMessages();

  return (
    <Providers locale={locale as Locale} messages={messages}>
      <div className="bg-black/90 relative min-h-[calc(100dvh-4rem)] w-full">
        <div className="relative h-full w-full">
          <Header />
          <main className="h-full w-full relative z-10 pt-16">{children}</main>
          <Footer />
        </div>
      </div>
    </Providers>
  );
}

function isValidLocale(locale: string): locale is Locale {
  return routing.locales.includes(locale as any);
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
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
        className={cn(rubik.variable, 'font-sans', 'dark', 'subpixel-antialiased')}
        lang={locale}
      >
        <head>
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
        <body>
          <ErrorLayoutSync
            error={{
              name: 'Something went wrong',
              message: e?.toString() ?? '',
            }}
            locale={locale}
          />
        </body>
      </html>
    );
  }
}
