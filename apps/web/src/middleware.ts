import ENGLISH_ONLY_ROUTES from '@web/data/englishOnlyRoutes';
import { routing } from '@web/src/i18n/routing';
import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';

// Create the next-intl middleware
const intlMiddleware = createMiddleware(routing);

// Helper function to check if request is from external site (not our own domain)
function isExternalReferrer(req: NextRequest): boolean {
  const referer = req.headers.get('referer') || '';
  const siteDomain = process.env.NEXT_PUBLIC_SITE_DOMAIN || '';

  // If no referrer or referrer doesn't include our domain, it's external
  return !referer || !referer.includes(siteDomain.replace(/^https?:\/\//, ''));
}

// Check if the current path is in the English-only list
function isEnglishOnlyRoute(pathname: string): boolean {
  return ENGLISH_ONLY_ROUTES.some((route) => pathname.startsWith(route));
}

/**
 * Prevent middleware from running on Next.js internals, API routes and static assets.
 * This avoids build‐time regex limits in config.matcher, slashes needless edge invocations
 * and keeps cost and latency down.
 */
const SKIPPED_PATHS =
  /^\/(_next|api|_next\/static|_next\/image|favicon\.ico|.*\.png$|.*\.svg$|.*\.jpg$|.*\.jpeg$|.*\.gif$|.*\.css$|.*\.js$|.*\.json$|.*\.xml$|.*\.txt$|.*\.woff2$|.*\.webp$)/;

export async function middleware(req: NextRequest) {
  const { pathname, origin } = req.nextUrl;

  if (SKIPPED_PATHS.test(pathname)) {
    return NextResponse.next();
  }

  // Extract locale from pathname if it exists
  const pathnameHasLocale = routing.locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  // Handle English-only routes accessed with non-English locale
  if (pathnameHasLocale) {
    const localeMatch = routing.locales.find(
      (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
    );
    if (localeMatch && localeMatch !== 'en') {
      const pathWithoutLocale = pathname.replace(`/${localeMatch}`, '') || '/';
      if (isEnglishOnlyRoute(pathWithoutLocale)) {
        const response = NextResponse.redirect(new URL(pathWithoutLocale, origin));
        response.cookies.set('NEXT_LOCALE', 'en', {
          path: '/',
          maxAge: 31536000, // 1 year
          sameSite: 'lax',
        });
        return response;
      }
    }
  }

  // Apply next-intl middleware first
  const intlResponse = intlMiddleware(req);

  // Handle external referrers
  if (intlResponse) {
    // For external referrers without locale, set English preference cookie
    if (!pathnameHasLocale && isExternalReferrer(req)) {
      intlResponse.cookies.set('NEXT_LOCALE', 'en', {
        path: '/',
        maxAge: 31536000, // 1 year
        sameSite: 'lax',
      });
    }

    return intlResponse;
  }

  // Fallback response
  const response = NextResponse.next();

  // For external referrers without locale, set English preference cookie
  if (!pathnameHasLocale && isExternalReferrer(req)) {
    response.cookies.set('NEXT_LOCALE', 'en', {
      path: '/',
      maxAge: 31536000, // 1 year
      sameSite: 'lax',
    });
  }

  return response;
}

export const config = {
  matcher: ['/:path*'],
};
