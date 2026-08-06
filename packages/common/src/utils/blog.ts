import { defaultLocale } from "../constants/i18n";

// Public URL of a blog post. The default locale is served without a prefix, so
// the API's redirect writer and the web app's cache revalidation must agree on
// this shape or a slug change silently 404s.
export const blogPath = (locale: string, slug: string) =>
  locale === defaultLocale ? `/blog/${slug}` : `/${locale}/blog/${slug}`;

export const blogIndexPath = (locale: string) =>
  locale === defaultLocale ? "/blog" : `/${locale}/blog`;
