import { routing } from '@web/src/i18n/routing';
import createMiddleware from 'next-intl/middleware';

import { NextRequest } from 'next/server';

const intlMiddleware = createMiddleware(routing);

export function middleware(request: NextRequest) {
  console.log('🔍 Matching path:', request.nextUrl.pathname);
  return intlMiddleware(request);
}

export const config = {
  matcher: [
    '/((?!api|_next/.*|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?|ttf|otf|mp4|webm)).*)',
  ],
};
