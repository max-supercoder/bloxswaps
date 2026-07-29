import { env } from "@web/env.mts";
import {
  type BlogTarget,
  revalidateAllBlogs,
  revalidateBlogTargets,
} from "@web/src/lib/contentful/revalidate-blog";
import { NextResponse } from "next/server";

const badRequest = (message: string) =>
  NextResponse.json({ message }, { status: 400 });

const isBlogTarget = (value: unknown): value is BlogTarget => {
  const target = value as BlogTarget | null;
  return (
    typeof target === "object" &&
    target !== null &&
    !!target.locale &&
    typeof target.locale === "string" &&
    !!target.slug &&
    typeof target.slug === "string"
  );
};

export async function POST(request: Request) {
  const secret = request.headers.get("secret");
  if (secret !== env.REVALIDATE_SECRET)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return badRequest("Invalid JSON body");

  const { all, targets } = body as { all?: unknown; targets?: unknown };
  if (all !== undefined && typeof all !== "boolean")
    return badRequest("all must be a boolean");
  if (targets !== undefined && !Array.isArray(targets))
    return badRequest("targets must be an array");

  const revalidated = all
    ? revalidateAllBlogs()
    : revalidateBlogTargets((targets ?? []).filter(isBlogTarget));

  return NextResponse.json({ revalidated });
}
