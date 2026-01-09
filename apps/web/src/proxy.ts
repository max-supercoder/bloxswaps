import { routing } from '@web/src/i18n/routing';
import createMiddleware from 'next-intl/middleware';

import { type NextRequest, NextResponse } from 'next/server';

const intlMiddleware = createMiddleware(routing);

export function proxy(request: NextRequest) {
  const response = intlMiddleware(request);

  if (!response) return response;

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
