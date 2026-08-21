import { contentJson } from "../../../lib/content/response";
import { listCategories } from "../../../lib/content/taxonomy";

export async function GET() {
  return contentJson(await listCategories());
}
