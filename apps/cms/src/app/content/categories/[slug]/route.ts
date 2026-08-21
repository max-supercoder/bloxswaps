import type { Category } from "../../../../../generated/client";
import { contentJson, contentNotFound } from "../../../../lib/content/response";
import { getCategoryBySlug } from "../../../../lib/content/taxonomy";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: Category["slug"] }> },
) {
  const { slug } = await params;

  const category = await getCategoryBySlug(slug);
  if (!category) return contentNotFound(`Category ${slug} not found`);

  return contentJson(category);
}
