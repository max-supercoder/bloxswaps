import { env } from "@web/env.mts";
import { translateBlogEntry } from "@web/src/lib/contentful/translate-blog";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  let body: { entryId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }

  const { entryId } = body;
  if (!entryId || typeof entryId !== "string")
    return NextResponse.json(
      { message: "entryId is required" },
      { status: 400 },
    );

  try {
    const result = await translateBlogEntry(entryId);
    revalidateTag("contentful-blog-list", { expire: 0 });

    for (const t of result.translated) {
      revalidatePath(`/${t.locale}/blog/${t.slug}`);
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Blog translation failed:", error);
    return NextResponse.json(
      {
        message: "Translation failed",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
