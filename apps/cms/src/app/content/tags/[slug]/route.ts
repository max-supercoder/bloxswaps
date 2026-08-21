import type { Tag } from "../../../../../generated/client";
import { contentJson, contentNotFound } from "../../../../lib/content/response";
import { getTagBySlug } from "../../../../lib/content/taxonomy";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: Tag["slug"] }> },
) {
  const { slug } = await params;

  const tag = await getTagBySlug(slug);
  if (!tag) return contentNotFound(`Tag ${slug} not found`);

  return contentJson(tag);
}
