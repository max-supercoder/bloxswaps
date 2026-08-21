import type { PostTranslation } from "../../../../../../generated/client";
import { FEATURED_POSTS_LIMIT } from "../../../../../constants/content";
import { listFeaturedPosts } from "../../../../../lib/content/posts";
import { contentJson } from "../../../../../lib/content/response";

/// Posts flagged `isFeatured`, capped at FEATURED_POSTS_LIMIT. Returns a bare array.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: PostTranslation["locale"] }> },
) {
  const { locale } = await params;

  return contentJson(await listFeaturedPosts(locale, FEATURED_POSTS_LIMIT));
}
