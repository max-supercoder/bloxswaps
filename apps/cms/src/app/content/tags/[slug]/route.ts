import type { Tag } from "@cms/generated/client";
import { contentJson, contentNotFound } from "@cms/lib/content/response";
import { getTagBySlug } from "@cms/lib/content/taxonomy";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: Tag["slug"] }> },
) {
  const { slug } = await params;

  const tag = await getTagBySlug(slug);
  if (!tag) return contentNotFound(`Tag ${slug} not found`);

  return contentJson(tag);
}
