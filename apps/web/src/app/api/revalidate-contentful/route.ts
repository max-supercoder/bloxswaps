import { env } from "@web/env.mjs";
import { routing } from "@web/src/i18n/routing";
import { translateBlogEntry } from "@web/src/lib/contentful/translate-blog";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

function blogPath(locale: string, slug: string) {
  return locale === "en" ? `/blog/${slug}` : `/${locale}/blog/${slug}`;
}

function blogIndexPath(locale: string) {
  return locale === "en" ? "/blog" : `/${locale}/blog`;
}

export async function POST(request: Request) {
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const contentType = body.sys?.contentType?.sys?.id;
  const isDeleted = body.sys?.type === "DeletedEntry";
  const slug = body.fields?.slug?.["en-US"] ?? body.fields?.slug?.en;
  const locale =
    body.fields?.locale?.["en-US"] ?? body.fields?.locale?.en ?? "en";
  const entryId = body.sys?.id;
  const revalidated: string[] = [];

  try {
    if (isDeleted) {
      // Deleted entry: invalidate blog list + all index pages + sitemap
      revalidateTag("contentful-blog-list", { expire: 0 });
      revalidated.push("tag:contentful-blog-list");
      for (const loc of routing.locales) {
        revalidatePath(blogIndexPath(loc));
        revalidated.push(`path:${blogIndexPath(loc)}`);
      }
      revalidatePath("/sitemap.xml");
      revalidated.push("path:/sitemap.xml");
    } else if (contentType === "blog" && slug) {
      // Blog updated: invalidate the specific post path + the blog list for that locale
      revalidatePath(blogPath(locale, slug));
      revalidated.push(`path:${blogPath(locale, slug)}`);

      // Blog list needs refresh (title/description may have changed in listings)
      revalidateTag("contentful-blog-list", { expire: 0 });
      revalidated.push("tag:contentful-blog-list");

      // Blog index for this locale
      revalidatePath(blogIndexPath(locale));
      revalidated.push(`path:${blogIndexPath(locale)}`);

      revalidatePath("/sitemap.xml");
      revalidated.push("path:/sitemap.xml");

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
