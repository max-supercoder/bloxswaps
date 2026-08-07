import {
  blogIndexPath,
  blogPath,
  localePath,
  locales,
} from "@bloxswaps/common";
import type { PublicPostResponseDto } from "@bloxswaps/dto";
import { revalidatePath, revalidateTag } from "next/cache";
import { CONTENT_TAGS } from "./api/public-content";

export interface PostTarget {
  locale: PublicPostResponseDto["locale"];
  slug: PublicPostResponseDto["slug"];
}

// Busting the tag drops the API response, but the blog pages are ISR with a 24h window, so the
// page shell has to be re-rendered too or the reader still sees yesterday's HTML. Both are needed.
function revalidateSitemaps(revalidated: string[]) {
  for (const path of ["/sitemap.xml", "/sitemap-index.xml"]) {
    revalidatePath(path);
    revalidated.push(`path:${path}`);
  }
}

/** Invalidates the given post pages plus the blog index for each of their locales. */
export function revalidatePosts(targets: PostTarget[]): string[] {
  const revalidated: string[] = [];

  revalidateTag(CONTENT_TAGS.posts, { expire: 0 });
  revalidated.push(`tag:${CONTENT_TAGS.posts}`);

  for (const { locale, slug } of targets) {
    revalidatePath(blogPath(locale, slug));
    revalidated.push(`path:${blogPath(locale, slug)}`);
  }

  for (const locale of new Set(targets.map((target) => target.locale))) {
    revalidatePath(blogIndexPath(locale));
    revalidated.push(`path:${blogIndexPath(locale)}`);
  }

  revalidateSitemaps(revalidated);
  return revalidated;
}

/** Invalidates a CMS-managed route in every locale — page copy, meta and FAQs all live there. */
export function revalidatePages(paths: string[]): string[] {
  const revalidated: string[] = [];

  revalidateTag(CONTENT_TAGS.pages, { expire: 0 });
  revalidated.push(`tag:${CONTENT_TAGS.pages}`);

  for (const path of paths) {
    for (const locale of locales) {
      revalidatePath(localePath(locale, path));
      revalidated.push(`path:${localePath(locale, path)}`);
    }
  }

  return revalidated;
}

/**
 * Invalidates every content cache in every locale. Used for deletes, author/category edits and
 * any change whose blast radius isn't a known set of slugs.
 */
export function revalidateAllContent(): string[] {
  const revalidated: string[] = [];

  for (const tag of Object.values(CONTENT_TAGS)) {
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
