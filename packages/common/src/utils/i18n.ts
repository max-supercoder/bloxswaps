import {
  defaultLocale,
  HREFLANG_BY_LOCALE,
  type Locale,
  locales,
} from "../constants/i18n";

export const toHreflang = (locale: string) =>
  HREFLANG_BY_LOCALE[locale] ?? locale;

// The web app routes with localePrefix "as-needed", so English carries no prefix.
export const localePath = (locale: string, path: string) =>
  locale === defaultLocale ? path : `/${locale}${path}`;

export const blogPath = (locale: string, slug: string) =>
  localePath(locale, `/blog/${slug}`);

export const blogIndexPath = (locale: string) => localePath(locale, "/blog");

/// A tag has one slug across every language, so renaming it moves 21 URLs at once — which is why
/// the CMS writes a redirect per locale rather than one.
export const blogTagPath = (locale: string, slug: string) =>
  localePath(locale, `/blog/tag/${slug}`);

/// Picks a row for the requested locale, falling back to the English source rather than nothing.
/// Shared so the CMS and the web app agree on what a missing translation falls back to.
export const pickByLocale = <T extends { locale: string }>(
  rows: T[],
  locale: string,
) =>
  rows.find((row) => row.locale === locale) ??
  rows.find((row) => row.locale === defaultLocale);

/// Narrows a path segment or query value to a supported locale. Callers that read content fall back
/// to English on a missing translation, so an unknown code has to be rejected here — otherwise it
/// silently serves English instead of saying the locale does not exist.
export const isLocale = (value: string): value is Locale =>
  locales.includes(value as Locale);
