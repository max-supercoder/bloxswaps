import type { NextRequest } from "next/server";
import { z } from "zod";
import type { PostTranslation } from "../../../../../generated/client";
import { listPublishedPosts } from "../../../../lib/content/posts";
import {
  badRequest,
  contentJson,
  parsePagination,
} from "../../../../lib/content/response";

/// Published posts for a locale, newest first, with approved translations only.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locale: PostTranslation["locale"] }> },
) {
  const { locale } = await params;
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
