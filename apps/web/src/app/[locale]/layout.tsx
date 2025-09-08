import ENGLISH_ONLY_ROUTES from '@web/data/englishOnlyRoutes';
import type { InitialAuthUser } from '@web/src/@types/auth';
import LocaleParams from '@web/src/@types/locale-params';
import Providers from '@web/src/app/[locale]/providers';
import {
  getSession,
  getUserAppliedCode,
  getUserBalance,
  hasAuthCookie,
} from '@web/src/app/actions';
import { ContentLayout } from '@web/src/components/layout/RootLayoutShared';
import ErrorDisplay from '@web/src/components/ui/common/ErrorDisplay';
import { Locale } from '@web/src/i18n/request';
import { routing } from '@web/src/i18n/routing';
import generateSEO, { generateHreflangAlternates } from '@web/src/utils/seo';
import { Decimal } from 'decimal.js';
import { Metadata } from 'next';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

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

  // Generate optimized hreflang alternates
  const supportedLocales = isEnglishOnly ? ['en'] : routing.locales;
  const alternateLanguages = generateHreflangAlternates(
    path,
    supportedLocales,
    routing.defaultLocale
  );

  // Add x-default pointing to English version
  if (alternateLanguages['en']) {
    alternateLanguages['x-default'] = alternateLanguages['en'];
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

  if (!isValidLocale(locale)) {
    notFound();
  }

  // Set the locale for requests - using next-intl 4.0.2
  setRequestLocale(locale);

  const isEnglishOnly = isEnglishOnlyRoute(await params);
  const effectiveLocale = locale !== 'en' && isEnglishOnly ? 'en' : locale;
  const messages = await getMessages({ locale: effectiveLocale });

  // Prepare initial auth state from server
  let initialAuthUser: InitialAuthUser | null = null;

  try {
    const cookiePresent = await hasAuthCookie();
    if (cookiePresent) {
      const session = await getSession();
      if (session?.user) {
        const [siteBalance, appliedCode] = await Promise.all([
          getUserBalance().catch(() => new Decimal(0)),
          getUserAppliedCode().catch(() => null),
        ]);
        const user = session.user;
        initialAuthUser = {
          ...user,
          siteBalance,
          appliedCode: appliedCode ?? null,
        };
      }
    }
  } catch (e) {
    // Ignore session errors; render unauthenticated
    initialAuthUser = null;
  }

  try {
    return (
      <Providers
        initialAuthUser={initialAuthUser}
        locale={isEnglishOnly && locale !== 'en' ? ('en' as Locale) : (locale as Locale)}
        messages={messages}
      >
        <ContentLayout initialAuthUser={initialAuthUser}>{children}</ContentLayout>
        <div className="absolute inset-0 h-screen w-full pointer-events-none overflow-auto no-scrollbar">
          <div className="absolute inset-0 h-fit w-fit" id="portal-root" />
        </div>
      </Providers>
    );
  } catch (e) {
    // Note: In this error boundary, we can't use translations since the error might be in the translation system itself
    return (
      <ErrorDisplay
        message={e?.toString() ?? 'Unknown error'}
        returnLink="/"
        returnText="Return to Home"
        showDetails={false}
        title="Error"
      />
    );
  }
}
