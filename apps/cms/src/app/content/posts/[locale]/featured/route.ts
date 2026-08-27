import { isLocale } from "@bloxswaps/common";
import { FEATURED_POSTS_LIMIT } from "@cms/constants/content";
import type { PostTranslation } from "@cms/generated/client";
import { listFeaturedPosts } from "@cms/lib/content/posts";
import { badRequest, contentJson } from "@cms/lib/content/response";

/// Posts flagged `isFeatured`, capped at FEATURED_POSTS_LIMIT. Returns a bare array.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: PostTranslation["locale"] }> },
) {
  const { locale } = await params;
  if (!isLocale(locale)) return badRequest(`Unsupported locale ${locale}`);

  return contentJson(await listFeaturedPosts(locale, FEATURED_POSTS_LIMIT));
}
