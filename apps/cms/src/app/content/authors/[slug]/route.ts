import type { Author } from "../../../../../generated/client";
import { contentJson, contentNotFound } from "../../../../lib/content/response";
import { getAuthorBySlug } from "../../../../lib/content/taxonomy";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: Author["slug"] }> },
) {
  const { slug } = await params;

  const author = await getAuthorBySlug(slug);
  if (!author) return contentNotFound(`Author ${slug} not found`);

  return contentJson(author);
}
