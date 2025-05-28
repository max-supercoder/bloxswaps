import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ['en', 'es', 'fr', 'de', 'pt', 'ru', 'pl'],

  // Used when no locale matches
  defaultLocale: 'en',
  localePrefix: 'as-needed',

  pathnames: {
    '/trade': '/trade',
    '/': '/',
    '/faq': '/faq',
    '/admin': '/admin',
    '/blog': '/blog',
    '/terms-of-service': '/terms-of-service',
    '/privacy-policy': '/privacy-policy',
    '/refund-policy': '/refund-policy',
    '/affiliate': '/affiliate',
  },
});
