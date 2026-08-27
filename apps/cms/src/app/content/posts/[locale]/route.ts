import { isLocale } from "@bloxswaps/common";
import type { PostTranslation } from "@cms/generated/client";
import { listPublishedPosts } from "@cms/lib/content/posts";
import {
  badRequest,
  contentJson,
  parsePagination,
} from "@cms/lib/content/response";
import type { NextRequest } from "next/server";
import { z } from "zod";

/// Published posts for a locale, newest first, with approved translations only.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locale: PostTranslation["locale"] }> },
) {
  const { locale } = await params;
  if (!isLocale(locale)) return badRequest(`Unsupported locale ${locale}`);

  const { searchParams } = request.nextUrl;

  try {
    const pagination = parsePagination(searchParams);

    return contentJson(
      await listPublishedPosts(locale, pagination, {
        categorySlug: searchParams.get("categorySlug") ?? undefined,
        authorSlug: searchParams.get("authorSlug") ?? undefined,
        tagSlug: searchParams.get("tagSlug") ?? undefined,
      }),
    );
  } catch (error) {
    if (error instanceof z.ZodError)
      return badRequest(error.issues[0]?.message ?? "Invalid query");
    throw error;
  }
}
