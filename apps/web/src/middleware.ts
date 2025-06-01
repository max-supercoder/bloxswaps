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

// Helper function to detect device type with improved accuracy
function getDeviceType(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
  const ua = userAgent.toLowerCase();

  // More comprehensive mobile detection
  const mobileRegex = /android|webos|iphone|ipod|blackberry|iemobile|opera mini|mobile/i;
  // Tablet detection (excluding mobile)
  const tabletRegex = /ipad|android(?!.*mobile)|tablet|kindle|silk|playbook/i;

  if (tabletRegex.test(ua)) {
    return 'tablet';
  } else if (mobileRegex.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

// Check if the current path is in the English-only list
function isEnglishOnlyRoute(pathname: string): boolean {
  return ENGLISH_ONLY_ROUTES.some((route) => pathname.startsWith(route));
}

export async function middleware(req: NextRequest) {
  // Get the pathname from the URL
  const { pathname, origin } = req.nextUrl;
  const userAgent = req.headers.get('user-agent') || '';
  const deviceType = getDeviceType(userAgent);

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
        response.headers.set('x-device-type', deviceType);
        return response;
      }
    }
  }

  // Apply next-intl middleware first
  const intlResponse = intlMiddleware(req);

  // Add device type header and handle external referrers
  if (intlResponse) {
    intlResponse.headers.set('x-device-type', deviceType);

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

  // Fallback response with device type header
  const response = NextResponse.next();
  response.headers.set('x-device-type', deviceType);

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
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$|sitemap.xml|robots.txt).*)',
  ],
};
