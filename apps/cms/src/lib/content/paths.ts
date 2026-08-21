const DEFAULT_LOCALE = "en";

// The web app routes with localePrefix "as-needed", so English carries no prefix.
const localePath = (locale: string, path: string) =>
  locale === DEFAULT_LOCALE ? path : `/${locale}${path}`;

/**
 * Public URL of a blog post. The CMS writes redirects and cache-purge targets using this shape and
 * `apps/web` resolves them — the two must agree or a slug change silently 404s. Duplicated rather
 * than shared because the split is the point; it is a URL format, not code the CMS can import.
 */
export const blogPath = (locale: string, slug: string) =>
  localePath(locale, `/blog/${slug}`);
