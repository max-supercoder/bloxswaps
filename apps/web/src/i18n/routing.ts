import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ['en', 'de', 'fr', 'es', 'pt', 'ru', 'ar'],

  // Used when no locale matches
  defaultLocale: 'en',
  localePrefix: 'as-needed',

  pathnames: {
    '/trade': '/trade',
    '/': '/',
    '/faq': '/faq',
    '/admin': '/admin',
    '/login': '/login',
    '/dashboard': '/dashboard',
    '/about': '/about',
    '/blog': '/blog',
    '/terms-of-service': '/terms-of-service',
    '/privacy-policy': '/privacy-policy',
    '/refund-policy': '/refund-policy',
    '/affiliate': '/affiliate',
  },
});
