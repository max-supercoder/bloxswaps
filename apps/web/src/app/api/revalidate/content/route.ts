import { timingSafeEqual } from "node:crypto";
import { env } from "@web/env.mts";
import {
  type PostTarget,
  revalidateAllContent,
  revalidatePages,
  revalidatePosts,
} from "@web/src/lib/content-revalidate";
import { NextResponse } from "next/server";

// Called by the API's ContentRevalidateService whenever published content changes. Without it a
// newly published post would sit behind the blog pages' 24h ISR window.

const badRequest = (message: string) =>
  NextResponse.json({ message }, { status: 400 });

// The route is unauthenticated apart from this header, so the comparison is length-safe and
// constant-time — `!==` leaks the shared secret a byte at a time to anyone who can time it.
const isAuthorised = (provided: string | null) => {
  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(env.REVALIDATE_SECRET);
  return a.length === b.length && timingSafeEqual(a, b);
};

const isPostTarget = (value: unknown): value is PostTarget => {
  const target = value as PostTarget | null;
  return (
    typeof target === "object" &&
    target !== null &&
    typeof target.locale === "string" &&
    !!target.locale &&
    typeof target.slug === "string" &&
    !!target.slug
  );
};

export async function POST(request: Request) {
  if (!isAuthorised(request.headers.get("secret")))
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return badRequest("Invalid JSON body");

  const { all, targets, paths } = body as {
    all?: unknown;
    targets?: unknown;
    paths?: unknown;
  };
  if (all !== undefined && typeof all !== "boolean")
    return badRequest("all must be a boolean");
  if (targets !== undefined && !Array.isArray(targets))
    return badRequest("targets must be an array");
  if (paths !== undefined && !Array.isArray(paths))
    return badRequest("paths must be an array");

  if (all) return NextResponse.json({ revalidated: revalidateAllContent() });

  const postTargets = (targets ?? []).filter(isPostTarget);
  const pagePaths = (paths ?? []).filter(
    (path): path is string => typeof path === "string" && path.length > 0,
  );

  // Each helper busts its own tag and sitemaps, so only run the one the caller actually sent.
  const revalidated = [
    ...(postTargets.length ? revalidatePosts(postTargets) : []),
    ...(pagePaths.length ? revalidatePages(pagePaths) : []),
  ];

  return NextResponse.json({ revalidated });
}
