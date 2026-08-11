import { blogIndexPath, blogPath, locales } from "@bloxswaps/common";
import { revalidatePath, revalidateTag } from "next/cache";

export type BlogTarget = { locale: string; slug: string };

function revalidateRoutes(paths: string[], revalidated: string[]) {
  for (const path of new Set(paths)) {
    revalidatePath(path);
    revalidated.push(`path:${path}`);
  }
}

// The route cache is keyed by the path Next actually served, and next-intl
// rewrites default-locale requests onto `/en/...` — so the public path alone
// never purges an English page. Non-ASCII slugs are served percent-encoded.
const blogPostRoutes = (locale: string, slug: string) =>
  [slug, encodeURIComponent(slug)].flatMap((value) => [
    blogPath(locale, value),
    `/${locale}/blog/${value}`,
  ]);

const blogIndexRoutes = (locale: string) => [
  blogIndexPath(locale),
  `/${locale}/blog`,
];

// Sitemap data is cached under the same tags as the blog queries, but each XML
// route holds its own 24h cache on top of it. generateSitemaps() splits them
// per locale, and they sit outside the middleware matcher so they aren't
// rewritten.
const sitemapRoutes = () => [
  "/sitemap-index.xml",
  ...locales.map((locale) => `/sitemap/${locale}.xml`),
];

/** Invalidates the given post pages plus the blog index for each of their locales. */
export function revalidateBlogTargets(targets: BlogTarget[]): string[] {
  const revalidated: string[] = [];

  revalidateTag("contentful-blog-list", { expire: 0 });
  revalidated.push("tag:contentful-blog-list");

  revalidateRoutes(
    [
      ...targets.flatMap(({ locale, slug }) => blogPostRoutes(locale, slug)),
      ...[...new Set(targets.map((t) => t.locale))].flatMap(blogIndexRoutes),
      ...sitemapRoutes(),
    ],
    revalidated,
  );

  return revalidated;
}

/** Invalidates one locale's blog index — used when its featured article list changes. */
export function revalidateBlogIndex(locale: string): string[] {
  const revalidated: string[] = [];

  revalidateTag("contentful-blog-list", { expire: 0 });
  revalidated.push("tag:contentful-blog-list");

  revalidateRoutes(blogIndexRoutes(locale), revalidated);

  return revalidated;
}

/** Invalidates every blog cache in every locale — used for deletes and full flushes. */
export function revalidateAllBlogs(): string[] {
  const revalidated: string[] = [];

  for (const tag of [
    "contentful-blog-list",
    "contentful-categories",
    "contentful-tags",
    "contentful-authors",
  ]) {
    revalidateTag(tag, { expire: 0 });
    revalidated.push(`tag:${tag}`);
  }

  revalidateRoutes(
    [...locales.flatMap(blogIndexRoutes), ...sitemapRoutes()],
    revalidated,
  );

  return revalidated;
}
