import { translateBlogEntry } from "@bloxswaps/contentful";
import { env } from "@web/env.mts";
import {
  revalidateAllBlogs,
  revalidateBlogTargets,
} from "@web/src/lib/contentful/revalidate-blog";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

type ContentfulWebhookPayload = {
  sys?: {
    id?: string;
    type?: string;
    contentType?: { sys?: { id?: string } };
  };
  fields?: {
    slug?: Record<string, string>;
    locale?: Record<string, string>;
  };
};

export async function POST(request: Request) {
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  let body: ContentfulWebhookPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }

  const contentType = body.sys?.contentType?.sys?.id;
  const isDeleted = body.sys?.type === "DeletedEntry";
  const slug = body.fields?.slug?.["en-US"] ?? body.fields?.slug?.en;
  const locale =
    body.fields?.locale?.["en-US"] ?? body.fields?.locale?.en ?? "en";
  const entryId = body.sys?.id;
  let revalidated: string[] = [];

  try {
    if (isDeleted) {
      revalidated = revalidateAllBlogs();
    } else if (contentType === "blog" && slug) {
      revalidated = revalidateBlogTargets([{ locale, slug }]);

      // Auto-translate English blogs
      if (
        locale === "en" &&
        entryId &&
        env.DEEPL_API_KEY &&
        env.CONTENTFUL_MANAGEMENT_TOKEN
      ) {
        translateBlogEntry(entryId).catch((err) =>
          console.error(`Auto-translate failed for ${entryId}:`, err),
        );
      }
    } else if (contentType === "category") {
      // Category updated: only invalidate category caches
      revalidateTag("contentful-categories", { expire: 0 });
      revalidated.push("tag:contentful-categories");
    } else {
      // Unknown content type: conservative invalidation of blog list only
      revalidateTag("contentful-blog-list", { expire: 0 });
      revalidated.push("tag:contentful-blog-list");
    }

    return NextResponse.json({ revalidated: true, targets: revalidated });
  } catch (error) {
    return NextResponse.json(
      { message: "Revalidation error", error: (error as Error).message },
      { status: 500 },
    );
  }
}
