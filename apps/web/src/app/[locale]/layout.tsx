import { cn } from '@heroui/theme';
import ENGLISH_ONLY_ROUTES from '@web/data/englishOnlyRoutes';
import LocaleParams from '@web/src/@types/locale-params';
import Providers from '@web/src/app/[locale]/providers';
import { ContentLayout } from '@web/src/components/layout/RootLayoutShared';
import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';
import { Locale } from '@web/src/i18n/request';
import { routing } from '@web/src/i18n/routing';
import '@web/src/styles/globals.css';
import generateSEO from '@web/src/utils/seo';
import { Metadata } from 'next';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { Rubik } from 'next/font/google';
import Head from 'next/head';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

// Define Rubik font here, at the module scope
const rubik = Rubik({
  subsets: ['latin'],
  variable: '--font-rubik',
  display: 'swap',
  preload: true,
});

// Keep cache for layout rendering - the page itself will still be dynamic
export const revalidate = 3600;

// Precompute the static params to improve loading time
export function generateStaticParams() {
  return routing.locales.map((locale: Locale) => ({ locale }));
}

// This is used to verify if the locale is supported
function isValidLocale(locale: string): locale is Locale {
  return routing.locales.includes(locale as any);
}

export async function generateMetadata(props: LocaleParams): Promise<Metadata> {
  const params = await props.params;
  const { locale } = params;

  // Extract path without TypeScript errors
  let path = '';
  // Use same path extraction logic as in isEnglishOnlyRoute
  if ('rest' in params && Array.isArray(params.rest)) {
    path = `/${params.rest.join('/')}`;
  } else {
    const segments = Object.keys(params).filter((key) => key !== 'locale');
    if (segments.length > 0) {
      path = `/${segments[0]}`;
    }
  }

  // Check if current path is English-only
  const isEnglishOnly = isEnglishOnlyRoute(params);

  // For English-only pages, only include English version in hreflang
  const alternateLanguages = {};

  if (isEnglishOnly) {
    // Only English version exists
    alternateLanguages['en'] = `${process.env.NEXT_PUBLIC_SITE_DOMAIN}${path}`;
    // Add x-default pointing to English version
    alternateLanguages['x-default'] = `${process.env.NEXT_PUBLIC_SITE_DOMAIN}${path}`;
  } else {
    // All language versions exist
    routing.locales.forEach((lang) => {
      const localePath = lang === 'en' ? '' : `/${lang}`;
      alternateLanguages[lang] = `${process.env.NEXT_PUBLIC_SITE_DOMAIN}${localePath}${path}`;
    });
    // Add x-default pointing to English version
    alternateLanguages['x-default'] = `${process.env.NEXT_PUBLIC_SITE_DOMAIN}${path}`;
  }

  // For English-only routes, use default English metadata
  if (locale !== 'en' && isEnglishOnlyRoute(params)) {
    return {
      title: 'BloxSwaps',
      description: 'A decentralized exchange platform',
      alternates: {
        languages: alternateLanguages,
      },
    };
  }

  const t = await getTranslations({ locale });
  return generateSEO({
    title: t('PAGES.SEO.DEFAULT.TITLE'),
    description: t('PAGES.SEO.DEFAULT.DESC'),
    alternates: {
      languages: alternateLanguages,
    },
  });
}

// Check if the current path is in the English-only list
function isEnglishOnlyRoute(params: any): boolean {
  try {
    // Get the current pathname from params if available
    let pathname = '';

    // If we can extract route information from params
    if (params.rest) {
      pathname = `/${params.rest.join('/')}`;
    } else {
      // Check if there are segments in params that might indicate the current route
      const segments = Object.keys(params).filter((key) => key !== 'locale');
      if (segments.length > 0) {
        pathname = `/${segments[0]}`;
      }
    }

    // Check if any of the English-only routes match the current pathname
    for (const route of ENGLISH_ONLY_ROUTES) {
      if (pathname.startsWith(route)) {
        return true;
      }
    }

    // For routes like /admin, /login, etc. check if they are directly in the params
    for (const route of ENGLISH_ONLY_ROUTES) {
      const routeName = route.slice(1); // Remove leading slash
      if (params[routeName] !== undefined) {
        return true;
      }
    }

    return false;
  } catch (e) {
    console.error('Error determining if route is English-only:', e);
    return false;
  }
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const headersList = await headers();
  const deviceType = headersList.get('x-device-type') || 'desktop';

  if (!isValidLocale(locale)) {
    notFound();
  }

  // Set the locale for requests
  setRequestLocale(locale);

  const isEnglishOnly = isEnglishOnlyRoute(await params);
  const effectiveLocale = locale !== 'en' && isEnglishOnly ? 'en' : locale;
  const messages = await getMessages({ locale: effectiveLocale });

  try {
    return (
      <html
        suppressHydrationWarning
        className={cn(rubik.variable, 'font-sans', 'subpixel-antialiased')}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        lang={locale}
      >
        <Head>
          <meta charSet="utf-8" />
          <meta content="width=device-width" name="viewport" />
          <link href="/apple-touch-icon.png" rel="apple-touch-icon" sizes="180x180" />
          <link href="/favicon-32x32.png" rel="icon" sizes="32x32" type="image/png" />
          <link href="/favicon-16x16.png" rel="icon" sizes="16x16" type="image/png" />
          <link href="/favicon.ico" rel="icon" type="image/x-icon" />
          <meta content="#000000" name="msapplication-TileColor" />
          <meta content="#000000" name="theme-color" />
          <meta content={deviceType} name="x-device-type" />
        </Head>
        <body dir={locale === 'ar' ? 'rtl' : 'ltr'}>
          <Providers
            locale={isEnglishOnly && locale !== 'en' ? ('en' as Locale) : (locale as Locale)}
            messages={messages}
          >
            <ContentLayout>{children}</ContentLayout>
          </Providers>
          <div className="absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar">
            <div className="absolute inset-0 h-fit w-fit" id="portal-root" />
          </div>
        </body>
      </html>
    );
  } catch (e) {
    return (
      <html>
        <body>
          <ErrorDisplay
            message={e?.toString() ?? 'Unknown error'}
            returnLink="/"
            returnText="Return to Home"
            showDetails={false}
            title="Error"
          />
        </body>
      </html>
    );
  }
}
