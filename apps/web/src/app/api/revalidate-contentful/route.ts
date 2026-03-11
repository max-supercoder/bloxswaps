import config from "@web/data/i18n-shared.config";
import { env } from "@web/env.mjs";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  revalidateTag("contentful", { expire: 0 });

  const isDeleted = body.sys?.type === "DeletedEntry";

  if (isDeleted) {
    try {
      for (const locale of config.locales) {
        revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
      }
      revalidatePath("/sitemap.xml");
      return NextResponse.json({
        revalidated: true,
        message:
          "All Contentful cache and blog index pages revalidated due to deleted content",
      });
    } catch (error) {
      return NextResponse.json(
        { message: "Revalidation error", error: (error as Error).message },
        { status: 500 },
      );
    }
  }

  const slug =
    body.fields?.slug?.["en-US"] ?? body.fields?.slug?.en ?? body.sys?.slug;
  const locale =
    body.fields?.locale?.["en-US"] ?? body.fields?.locale?.en ?? "en";

  if (slug) {
    try {
      const path =
        locale === "en" ? `/blog/${slug}` : `/${locale}/blog/${slug}`;

      revalidatePath(path);
      revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
      revalidatePath("/sitemap.xml");

      return NextResponse.json({
        revalidated: true,
        path,
        source: "webhook-payload",
      });
    } catch (error) {
      console.error("Failed to revalidate specific path:", error);
    }
  }

  try {
    for (const locale of config.locales) {
      revalidatePath(`/${locale === "en" ? "" : `${locale}/`}blog`);
    }
    revalidatePath("/sitemap.xml");

    return NextResponse.json({
      revalidated: true,
      message:
        "All Contentful cache and blog pages revalidated (slug not in webhook payload)",
    });
  } catch (error) {
    return NextResponse.json(
      { message: "Revalidation error", error: (error as Error).message },
      { status: 500 },
    );
  }
}
