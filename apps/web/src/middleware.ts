import ENGLISH_ONLY_ROUTES from '@web/data/englishOnlyRoutes';
import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

// Create the next-intl middleware using the imported routing configuration
const intlMiddleware = createMiddleware(routing);

// Helper function to check if a route is English-only
function isEnglishOnlyRoute(pathname: string): boolean {
  // Strip any locale prefix like /en/ or /fr/ before checking
  const pathnameWithoutLocale = pathname.replace(/^\/([a-z]{2})(?:\/|$)/, '/');
  return ENGLISH_ONLY_ROUTES.some(
    (route) => pathnameWithoutLocale === route || pathnameWithoutLocale.startsWith(`${route}/`)
  );
}

// Helper function to detect tablets from user agent
function isTablet(userAgent: string): boolean {
  const tabletRegex =
    /(ipad|tablet|(android(?!.*mobile))|(windows(?!.*phone)(.*touch))|kindle|playbook|silk|(puffin(?!.*(IP|AP|WP))))/i;
  return tabletRegex.test(userAgent);
}

// Helper function to detect mobile devices from user agent
function isMobile(userAgent: string): boolean {
  const mobileRegex =
    /(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino/i;
  return mobileRegex.test(userAgent);
}

// Helper function to detect iPads specifically (including newer ones that report as desktop)
function isIPad(req: NextRequest): boolean {
  const userAgent = req.headers.get('user-agent') || '';

  // Check for traditional iPad user agent
  if (userAgent.includes('iPad')) return true;

  // Modern iPads don't report as iPad in user agent, so we need additional checks
  const platform = req.headers.get('sec-ch-ua-platform');
  const isMacOS = platform?.includes('macOS') || userAgent.includes('Macintosh');
  const hasTouch = req.headers.get('sec-ch-ua-mobile') === '?1';

  // If it's a touch-enabled MacOS device, it's likely an iPad
  return isMacOS && hasTouch;
}

function getDeviceType(req: NextRequest): 'mobile' | 'tablet' | 'desktop' {
  const userAgent = req.headers.get('user-agent') || '';

  // First check for iPad specifically
  if (isIPad(req)) return 'tablet';

  // Then check for other tablets
  if (isTablet(userAgent)) return 'tablet';

  // Then check for mobile devices
  if (isMobile(userAgent)) return 'mobile';

  // Default to desktop
  return 'desktop';
}

// Custom middleware function that wraps next-intl middleware
export async function middleware(req: NextRequest): Promise<NextResponse | undefined> {
  const { pathname, origin } = req.nextUrl;
  const requestCookies = req.cookies;

  const urlLocaleMatch = pathname.match(/^\/([a-z]{2})(?:(?=\/)|$)/);
  const urlLocale = urlLocaleMatch ? urlLocaleMatch[1] : '';
  // This is the path component after any locale prefix. e.g. /admin from /fr/admin, or / from /en
  const pathAfterUrlLocale = urlLocaleMatch
    ? pathname.substring(urlLocaleMatch[0].length) || '/'
    : pathname;

  const preferredLocaleCookie = requestCookies.get('locale-preference')?.value;
  let finalResponse: NextResponse | undefined;
  let newCookieValue: string | undefined = undefined;

  // Determine if the essential content path is English-only.
  // isEnglishOnlyRoute internally strips prefixes, so we can pass pathname directly.
  const isCurrentPathContentEnglishOnly = isEnglishOnlyRoute(pathname);

  if (urlLocale) {
    // A locale is present in the URL
    if (!routing.locales.includes(urlLocale as any)) {
      // 1. Invalid locale in URL (e.g. /xx/page)
      // Redirect to default locale's version of the page.
      const targetPath = `/${routing.defaultLocale}${pathAfterUrlLocale === '/' ? '' : pathAfterUrlLocale}`;
      finalResponse = NextResponse.redirect(new URL(targetPath, origin));
      newCookieValue = routing.defaultLocale; // Set preference to default
    } else {
      // Valid locale in URL
      if (urlLocale !== 'en' && isCurrentPathContentEnglishOnly) {
        // 2. Valid non-English locale in URL for an English-only page (e.g. /fr/admin)
        // Redirect to the English version of the page.
        // Set cookie to the attempted locale (urlLocale), as this was their explicit URL choice.
        // The subsequent request for /en/admin will then decide not to change it from 'fr' to 'en'.
        const targetPath = `/en${pathAfterUrlLocale === '/' ? '' : pathAfterUrlLocale}`;
        finalResponse = NextResponse.redirect(new URL(targetPath, origin));
        newCookieValue = urlLocale; // User typed /fr/admin, their preference becomes 'fr'
      } else if (urlLocale === 'en' && isCurrentPathContentEnglishOnly) {
        // 3a. URL is /en/english-only-page (e.g. /en/admin)
        // Only set cookie to 'en' if preference isn't already a valid non-'en' locale.
        // If pref was 'fr', and they land here (e.g. from /fr/admin redirect or direct nav), pref stays 'fr'.
        if (
          !(
            preferredLocaleCookie &&
            routing.locales.includes(preferredLocaleCookie as any) &&
            preferredLocaleCookie !== 'en'
          )
        ) {
          newCookieValue = 'en';
        }
        finalResponse = intlMiddleware(req);
      } else {
        // 3b. Valid locale in URL for a non-English-only page (e.g. /fr/blogs)
        // OR URL is /en/non-english-only-page (e.g. /en/blogs)
        // This locale becomes the preference.
        newCookieValue = urlLocale;
        finalResponse = intlMiddleware(req);
      }
    }
  } else {
    // No locale in the URL (e.g. /admin, /blogs)
    const currentPathnameForContent = pathname; // Pathname is the content path

    if (isEnglishOnlyRoute(currentPathnameForContent)) {
      // 4. English-only page accessed without a locale prefix (e.g. /admin)
      // Serve English content.
      // Do not change cookie to 'en' if a valid non-'en' preference already exists.
      if (
        !(
          preferredLocaleCookie &&
          routing.locales.includes(preferredLocaleCookie as any) &&
          preferredLocaleCookie !== 'en'
        )
      ) {
        // Set/confirm cookie to 'en' if no valid non-'en' pref exists (i.e., no pref, invalid pref, or already 'en').
        newCookieValue = 'en'; // Assuming 'en' is suitable for English-only page default pref.
      }
      finalResponse = intlMiddleware(req); // Let next-intl handle locale detection/redirect for its part
    } else {
      // 5. Not an English-only page, accessed without a locale prefix (e.g. /blogs)
      // Use the preferred locale from cookie if valid and non-default.
      if (
        preferredLocaleCookie &&
        preferredLocaleCookie !== routing.defaultLocale &&
        routing.locales.includes(preferredLocaleCookie as any)
      ) {
        // Valid, non-default preferred locale found. Redirect to that locale's version.
        const targetPath = `/${preferredLocaleCookie}${currentPathnameForContent === '/' ? '' : currentPathnameForContent}`;
        finalResponse = NextResponse.redirect(new URL(targetPath, origin));
        // Cookie is already correct, so newCookieValue remains undefined.
      } else {
        // No valid non-default preference, or preference is default. Serve default locale.
        // If cookie was missing or invalid, set it to the default locale.
        if (!preferredLocaleCookie || !routing.locales.includes(preferredLocaleCookie as any)) {
          newCookieValue = routing.defaultLocale;
        }
        finalResponse = intlMiddleware(req);
      }
    }
  }

  // Ensure a response object exists if intlMiddleware didn't return one (e.g., if it just called next()).
  if (!finalResponse) {
    finalResponse = NextResponse.next({ request: req }); // Allows request to proceed to page/handler
  }

  // Apply the cookie if a new value was determined AND it's different from the current cookie,
  // OR if a new value was determined and there was no cookie initially.
  if (newCookieValue && (newCookieValue !== preferredLocaleCookie || !preferredLocaleCookie)) {
    // Correctly escape backticks and template literal expressions for the console.log message
    finalResponse.cookies.set('locale-preference', newCookieValue, {
      path: '/',
      sameSite: 'lax',
      maxAge: 31536000,
    }); // Max age 1 year
  }

  // Detect device type
  const deviceType = getDeviceType(req);

  // Create response
  const response = finalResponse as NextResponse;

  // Set device type in response headers
  response.headers.set('x-device-type', deviceType);

  return response;
}

export const config = {
  matcher: [
    // Match all pathnames except for system routes
    '/((?!api|_next|_vercel|assets|favicon|images|svg|sitemap|robots.txt).*)',
  ],
};
