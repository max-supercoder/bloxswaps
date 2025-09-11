import { defineRouting } from 'next-intl/routing';
import config from '../../data/i18n-shared.config';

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
    '/blog': '/blog',
    '/terms-of-service': '/terms-of-service',
    '/privacy-policy': '/privacy-policy',
    '/refund-policy': '/refund-policy',
    '/affiliate': '/affiliate',
    '/prices': '/prices',
  },
});
