import type { NextRequest } from "next/server";
import { getPublicPage } from "../../../lib/content/pages";
import {
  badRequest,
  contentJson,
  contentNotFound,
} from "../../../lib/content/response";

const DEFAULT_LOCALE = "en";

/// CMS copy for a registered route — body, FAQs and meta, plus the `faqSchema` toggle so the page
/// and its JSON-LD cannot disagree.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const path = searchParams.get("path");
  if (!path) return badRequest("path is required");

  const page = await getPublicPage(
    path,
    searchParams.get("locale") ?? DEFAULT_LOCALE,
  );
  if (!page) return contentNotFound(`No page registered at ${path}`);

  return contentJson(page);
}
