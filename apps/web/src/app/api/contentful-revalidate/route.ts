import { env } from "@web/env.mts";
import {
  type BlogTarget,
  revalidateAllBlogs,
  revalidateBlogTargets,
} from "@web/src/lib/contentful/revalidate-blog";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  let body: { all?: boolean; targets?: BlogTarget[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }

  const revalidated = body.all
    ? revalidateAllBlogs()
    : revalidateBlogTargets(
        (body.targets ?? []).filter((t) => t?.locale && t?.slug),
      );

  return NextResponse.json({ revalidated });
}
