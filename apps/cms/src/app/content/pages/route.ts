import { defaultLocale } from "@bloxswaps/common";
import { getPublicPage } from "@cms/lib/content/pages";
import {
  badRequest,
  contentJson,
  contentNotFound,
} from "@cms/lib/content/response";
import type { NextRequest } from "next/server";

/// CMS copy for a registered route — body, FAQs and meta, plus the `faqSchema` toggle so the page
/// and its JSON-LD cannot disagree.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const path = searchParams.get("path");
  if (!path) return badRequest("path is required");

  const page = await getPublicPage(
    path,
    searchParams.get("locale") ?? defaultLocale,
  );
  if (!page) return contentNotFound(`No page registered at ${path}`);

  return contentJson(page);
}
