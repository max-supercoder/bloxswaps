import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

// List of paths that should only be available in English
const ENGLISH_ONLY_ROUTES = [
  '/admin',
  '/login',
  '/about',
  '/blog',
  '/terms-of-service',
  '/privacy-policy',
  '/refund-policy',
];

// Create the next-intl middleware
const intlMiddleware = createMiddleware(routing);

// Helper function to check if a route is English-only
function isEnglishOnlyRoute(pathname: string): boolean {
  const pathnameWithoutLocale = pathname.replace(/^\/[a-z]{2}(?:\/|$)/, '/');
  return ENGLISH_ONLY_ROUTES.some(
    (route) => pathnameWithoutLocale === route || pathnameWithoutLocale.startsWith(`${route}/`)
  );
}

// Custom middleware function that wraps next-intl middleware
export default async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Extract locale from the pathname if present
  const localeMatch = pathname.match(/^\/([a-z]{2})(?:\/|$)/);
  const locale = localeMatch ? localeMatch[1] : '';
  const pathnameWithoutLocale = locale ? pathname.replace(`/${locale}`, '') : pathname;

  // If we have a non-English locale, check if attempting to access English-only route
  if (locale && locale !== 'en') {
    // Check if the current route is an English-only route
    if (isEnglishOnlyRoute(pathname)) {
      // Redirect to the English version
      const newPath = `/en${pathnameWithoutLocale}`;
      console.log(`Redirecting ${pathname} to ${newPath} (English-only route)`);

      return NextResponse.redirect(new URL(newPath, request.nextUrl.origin));
    }
  }
  // If user is on English locale but has a preferred locale stored in cookie
  else if (locale === 'en' || !locale) {
    // Check if the path is NOT an English-only route
    if (!isEnglishOnlyRoute(pathname)) {
      // Get preferred locale from the locale-storage item in localStorage
      // We can't directly access localStorage from the middleware, so we'll use cookies instead
      const preferredLocale = request.cookies.get('locale-preference')?.value;

      // If we have a preferred locale that isn't English, redirect to that locale
      if (preferredLocale && preferredLocale !== 'en') {
        const currentPath = pathnameWithoutLocale || '/';
        const newPath = `/${preferredLocale}${currentPath}`;

        // Only redirect if we're actually changing the path
        if (pathname !== newPath) {
          console.log(`Restoring preferred locale: ${pathname} to ${newPath}`);
          return NextResponse.redirect(new URL(newPath, request.nextUrl.origin));
        }
      }
    }
  }

  // For all other cases, use the standard next-intl middleware
  return intlMiddleware(request);
}

export const config = {
  matcher: [
    // Match all pathnames except for system routes
    '/((?!api|_next|_vercel|assets|favicon|images|svg|sitemap|robots.txt).*)',
  ],
};
