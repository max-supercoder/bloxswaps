// app/api/revalidate/route.ts
import config from "@web/data/i18n-shared.config";
import { env } from "@web/env.mjs";
import { getContentfulClient } from "@web/src/lib/contentful/contentfulClient";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  // Verify the secret from Contentful webhook
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  // Check if this is a deleted entry
  const isDeleted = body.sys?.type === "DeletedEntry";

  // For deleted entries, revalidate all blog pages
  if (isDeleted) {
    try {
      // Revalidate all blog index pages for all locales
      for (const locale of config.locales) {
        // Add all your supported locales
        await revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
      }
      await revalidatePath("/sitemap.xml");
      return NextResponse.json({
        revalidated: true,
        message: "Blog index pages revalidated due to deleted content",
      });
    } catch (error) {
      return NextResponse.json(
        { message: "Revalidation error", error: (error as Error).message },
        { status: 500 },
      );
    }
  }

  // For published entries, extract locale and slug directly from the webhook payload if possible
  if (body.fields?.slug && body.fields?.locale) {
    try {
      const slug = body.fields.slug["en-US"];
      const locale = body.fields.locale["en-US"];

      if (slug && locale) {
        const path = locale === "en" ? `/blog/${slug}` : `/${locale}/blog/${slug}`;

        await revalidatePath(path);
        await revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
        await revalidatePath("/sitemap.xml");

        return NextResponse.json({
          revalidated: true,
          path,
          source: "webhook-payload",
        });
      }
    } catch (error) {
      // If we can't extract from webhook payload, continue to fallback method
      console.error("Failed to extract from webhook payload:", error);
    }
  }

  // Fallback: Query Contentful API to get the entry details
  try {
    const contentfulClient = await getContentfulClient();
    const entry = await contentfulClient.GetBlogById({
      id: body.sys.id,
    });

    if (!entry || !entry.blogCollection?.items?.length) {
      // If entry not found, revalidate all blog pages
      for (const locale of ["en", "es", "fr"]) {
        await revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
      }
      await revalidatePath("/sitemap.xml");

      return NextResponse.json({
        revalidated: true,
        message: "Blog index pages revalidated (entry not found in API)",
      });
    }

    const slug = entry.blogCollection?.items[0]?.slug;
    if (!slug) {
      throw new Error("Slug not found");
    }
    const locale = entry.blogCollection?.items[0]?.locale;

    const path = locale === "en" ? `/blog/${slug}` : `/${locale}/blog/${slug}`;

    await revalidatePath(path);
    await revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
    await revalidatePath("/sitemap.xml");

    return NextResponse.json({
      revalidated: true,
      path,
      source: "contentful-api",
    });
  } catch (error) {
    return NextResponse.json(
      { message: "Revalidation error", error: (error as Error).message },
      { status: 500 },
    );
  }
}
