import type { PostTranslation } from "../../../../../../generated/client";
import { getPublishedPost } from "../../../../../lib/content/posts";
import {
  contentJson,
  contentNotFound,
} from "../../../../../lib/content/response";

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

  const post = await getPublishedPost(locale, slug);
  if (!post) return contentNotFound(`Post ${slug} not found in ${locale}`);

  return contentJson(post);
}
