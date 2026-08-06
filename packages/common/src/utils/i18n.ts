import { defaultLocale, HREFLANG_BY_LOCALE } from "../constants/i18n";

export const toHreflang = (locale: string) =>
  HREFLANG_BY_LOCALE[locale] ?? locale;

// The web app routes with localePrefix "as-needed", so English carries no prefix.
export const localePath = (locale: string, path: string) =>
  locale === defaultLocale ? path : `/${locale}${path}`;

export const blogPath = (locale: string, slug: string) =>
  localePath(locale, `/blog/${slug}`);

export const blogIndexPath = (locale: string) => localePath(locale, "/blog");
