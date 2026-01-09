import { routing } from '@web/src/i18n/routing';
import createMiddleware from 'next-intl/middleware';

import { type NextRequest, NextResponse } from 'next/server';
import type { Locale } from './i18n/request';
import { isValidLocale } from './i18n/utils';

const intlMiddleware = createMiddleware(routing);

export function proxy(request: NextRequest) {
  const response = intlMiddleware(request);

  if (!response) return response;

  const hasSessionCookie = request.cookies.has('bloxswaps.sid');

  const pathname = request.nextUrl.pathname;

  const pathParts = pathname.split('/').filter(Boolean);
  const firstPart = pathParts[0];

  const locale: Locale = firstPart && isValidLocale(firstPart) ? firstPart : 'en';

  // If first part is a locale, path starts after it, otherwise it's the whole path
  const pathWithoutLocale =
    firstPart && isValidLocale(firstPart)
      ? '/' + (pathParts.slice(1).join('/') || '')
      : '/' + (pathParts.join('/') || '');

  console.log(
    `Proxy middleware: locale=${locale}, pathWithoutLocale=${pathWithoutLocale}, hasSessionCookie=${hasSessionCookie}`
  );

  // Redirect authenticated users away from homepage only
  if (hasSessionCookie && pathWithoutLocale === '/') {
    console.log(`Redirecting authenticated user to /${locale === 'en' ? '' : locale + '/'}trade`);
    const tradeUrl = new URL(`${locale === 'en' ? '' : `/${locale}`}/trade`, request.url);
    return NextResponse.redirect(tradeUrl, { status: 301 });
  }

  if (response.status === 307) {
    const location = response.headers.get('location');
    if (!location) return response;

    const newRes = NextResponse.redirect(location, { status: 301 });

    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'location') return;
      newRes.headers.set(key, value);
    });

    for (const cookie of response.cookies.getAll()) {
      newRes.cookies.set(cookie);
    }

    return newRes;
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/.*|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|ttf|otf|mp4|webm)).*)',
  ],
};
