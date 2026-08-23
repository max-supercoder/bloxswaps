import { contentJson } from "@cms/lib/content/response";
import { listTags } from "@cms/lib/content/taxonomy";

export async function GET() {
  return contentJson(await listTags());
}
