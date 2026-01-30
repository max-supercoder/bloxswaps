import config from '@web/data/i18n-shared.config';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: config.locales,

  // Used when no locale matches
  defaultLocale: config.defaultLocale,
  localePrefix: 'as-needed',

  pathnames: {
    '/trade': '/trade',
    '/': '/',
    '/faq': '/faq',
    '/admin': '/admin',
    '/admin/users': '/admin/users',
    '/admin/trades': '/admin/trades',
    '/admin/system': '/admin/system',
    '/blog': '/blog',
    '/terms-of-service': '/terms-of-service',
    '/privacy-policy': '/privacy-policy',
    '/refund-policy': '/refund-policy',
    '/affiliate': '/affiliate',
    '/values': '/values',
  },
});
