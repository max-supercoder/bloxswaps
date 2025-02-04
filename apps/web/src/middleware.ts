import createMiddleware from 'next-intl/middleware';
import { locales } from './i18n';

export default createMiddleware({
  // List of all locales that are supported
  locales: locales,
  defaultLocale: 'en',
  // Don't prefix the default locale
  localePrefix: 'as-needed',
});

export const config = {
  // Match all pathnames except for
  // - /api, /_next, /_vercel, /favicon.ico, etc.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
