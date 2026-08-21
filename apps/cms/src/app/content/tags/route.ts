import { contentJson } from "../../../lib/content/response";
import { listTags } from "../../../lib/content/taxonomy";

export async function GET() {
  return contentJson(await listTags());
}
