import { contentJson } from "@cms/lib/content/response";
import { listAuthors } from "@cms/lib/content/taxonomy";

export async function GET() {
  return contentJson(await listAuthors());
}
