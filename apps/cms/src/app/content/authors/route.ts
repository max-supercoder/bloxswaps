import { contentJson } from "../../../lib/content/response";
import { listAuthors } from "../../../lib/content/taxonomy";

export async function GET() {
  return contentJson(await listAuthors());
}
