import { isLocale } from "@bloxswaps/common";
import type { PostTranslation } from "@cms/generated/client";
import { getPublishedPost } from "@cms/lib/content/posts";
import {
  badRequest,
  contentJson,
  contentNotFound,
} from "@cms/lib/content/response";

/// A single published post. Slugs are per-locale, so the response carries `alternates` for hreflang.
export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{
      locale: PostTranslation["locale"];
      slug: PostTranslation["slug"];
    }>;
  },
) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return badRequest(`Unsupported locale ${locale}`);

  const post = await getPublishedPost(locale, slug);
  if (!post) return contentNotFound(`Post ${slug} not found in ${locale}`);

  return contentJson(post);
}
