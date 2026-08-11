import { env } from "@web/env.mts";
import {
  revalidateAllBlogs,
  revalidateBlogIndex,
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
    // `language` links a `locale` entry whose id is `locale-<code>`.
    language?: Record<string, { sys?: { id?: string } }>;
  };
};

// The webhook payload stores the reference as a link; the locale code is the
// linked entry's id minus its `locale-` prefix.
const localeFromLanguage = (
  language: NonNullable<ContentfulWebhookPayload["fields"]>["language"],
) => {
  const id = language?.["en-US"]?.sys?.id ?? language?.en?.sys?.id;
  return id ? id.replace(/^locale-/, "") : "en";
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
  const locale = localeFromLanguage(body.fields?.language);
  let revalidated: string[] = [];

  try {
    if (isDeleted) {
      revalidated = revalidateAllBlogs();
    } else if (contentType === "blog" && slug) {
      // refreshes the site cache when content is published or deleted.
      revalidated = revalidateBlogTargets([{ locale, slug }]);
    } else if (contentType === "blogFeatured") {
      // The featured list has no page of its own — only its locale's blog index.
      revalidated = revalidateBlogIndex(locale);
    } else if (contentType === "category") {
      // Category updated: only invalidate category caches
      revalidateTag("contentful-categories", { expire: 0 });
      revalidated.push("tag:contentful-categories");
    } else if (contentType === "tag") {
      revalidateTag("contentful-tags", { expire: 0 });
      revalidated.push("tag:contentful-tags");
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
