import {
  createLocalizedPathnamesNavigation,
  createSharedPathnamesNavigation,
} from 'next-intl/navigation';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ['en', 'de', 'fr', 'es', 'pt', 'ru', 'ar'],

  // Used when no locale matches
  defaultLocale: 'en',

  pathnames: {
    '/': '/',
  },
});

// Lightweight wrappers around Next.js' navigation APIs
// that will consider the routing configuration
export const { Link, redirect, usePathname, useRouter } = createSharedPathnamesNavigation(routing);
export const { getPathname } = createLocalizedPathnamesNavigation(routing);
