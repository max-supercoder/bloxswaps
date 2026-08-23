import { contentJson } from "@cms/lib/content/response";
import { listCategories } from "@cms/lib/content/taxonomy";

export async function GET() {
  return contentJson(await listCategories());
}
