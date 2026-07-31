import { defaultLocale, locales } from "@bloxswaps/common";
import { revalidatePath, revalidateTag } from "next/cache";

export type BlogTarget = { locale: string; slug: string };

export const blogPath = (locale: string, slug: string) =>
  locale === defaultLocale ? `/blog/${slug}` : `/${locale}/blog/${slug}`;

export const blogIndexPath = (locale: string) =>
  locale === defaultLocale ? "/blog" : `/${locale}/blog`;

// Sitemap data is cached under the same tags as the blog queries, so busting
// the tags is what actually refreshes it; the path calls are belt-and-braces.
function revalidateSitemaps(revalidated: string[]) {
  for (const path of ["/sitemap.xml", "/sitemap-index.xml"]) {
    revalidatePath(path);
    revalidated.push(`path:${path}`);
  }
}

/** Invalidates the given post pages plus the blog index for each of their locales. */
export function revalidateBlogTargets(targets: BlogTarget[]): string[] {
  const revalidated: string[] = [];

  revalidateTag("contentful-blog-list", { expire: 0 });
  revalidated.push("tag:contentful-blog-list");

  for (const { locale, slug } of targets) {
    revalidatePath(blogPath(locale, slug));
    revalidated.push(`path:${blogPath(locale, slug)}`);
  }

  for (const locale of new Set(targets.map((t) => t.locale))) {
    revalidatePath(blogIndexPath(locale));
    revalidated.push(`path:${blogIndexPath(locale)}`);
  }

  revalidateSitemaps(revalidated);
  return revalidated;
}

/** Invalidates one locale's blog index — used when its featured article list changes. */
export function revalidateBlogIndex(locale: string): string[] {
  const revalidated: string[] = [];

  revalidateTag("contentful-blog-list", { expire: 0 });
  revalidated.push("tag:contentful-blog-list");

  revalidatePath(blogIndexPath(locale));
  revalidated.push(`path:${blogIndexPath(locale)}`);

  return revalidated;
}

/** Invalidates every blog cache in every locale — used for deletes and full flushes. */
export function revalidateAllBlogs(): string[] {
  const revalidated: string[] = [];

  for (const tag of [
    "contentful-blog-list",
    "contentful-categories",
    "contentful-authors",
  ]) {
    revalidateTag(tag, { expire: 0 });
    revalidated.push(`tag:${tag}`);
  }

  for (const locale of locales) {
    revalidatePath(blogIndexPath(locale));
    revalidated.push(`path:${blogIndexPath(locale)}`);
  }

  revalidateSitemaps(revalidated);
  return revalidated;
}
