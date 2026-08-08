import type { Prisma } from "@bloxswaps/database";
import { prisma } from "@bloxswaps/database/client";
import type { TiptapNode } from "../src/modules/content/tiptap";

/**
 * Repoints every stored image URL from one origin to another — used to put CloudFront in front of
 * the S3 bucket without re-uploading anything. Only the origin changes; keys stay identical, so
 * the same object is served either way and a half-finished run leaves a working site.
 *
 * Unlike rehost-images.ts this refuses to write without --apply. That script is additive and
 * idempotent; this one rewrites every image URL in the database, and a mistyped CDN_PUBLIC_URL
 * would point the whole blog at a host that does not exist.
 */
const FROM = requireEnv("S3_PUBLIC_URL").replace(/\/+$/, "");
const TO = requireEnv("CDN_PUBLIC_URL").replace(/\/+$/, "");

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set — add it to apps/api/.env`);
  return value;
}

const swap = (url: string | null | undefined) =>
  url?.startsWith(`${FROM}/`) ? `${TO}${url.slice(FROM.length)}` : null;

/** Rewrites image srcs in a Tiptap document in place, reporting whether anything changed. */
function rewriteBody(node: TiptapNode): boolean {
  let changed = false;

  if (node.type === "image" && typeof node.attrs?.src === "string") {
    const next = swap(node.attrs.src);
    if (next) {
      node.attrs.src = next;
      changed = true;
    }
  }

  for (const child of node.content ?? [])
    if (rewriteBody(child)) changed = true;

  return changed;
}

async function main() {
  const isApply = process.argv.includes("--apply");

  if (FROM === TO) throw new Error("S3_PUBLIC_URL and CDN_PUBLIC_URL match");

  console.log(`${FROM}\n  -> ${TO}\n`);

  const [posts, postBodies, pageBodies, categories, authors] =
    await prisma.$transaction([
      prisma.post.findMany({ select: { id: true, featuredImageUrl: true } }),
      prisma.postTranslation.findMany({ select: { id: true, body: true } }),
      prisma.pageTranslation.findMany({ select: { id: true, body: true } }),
      prisma.category.findMany({
        select: { id: true, featuredImageUrl: true, iconUrl: true },
      }),
      prisma.author.findMany({ select: { id: true, avatarUrl: true } }),
    ]);

  const counts = {
    posts: 0,
    postBodies: 0,
    pageBodies: 0,
    categories: 0,
    authors: 0,
  };

  for (const post of posts) {
    const featuredImageUrl = swap(post.featuredImageUrl);
    if (!featuredImageUrl) continue;
    counts.posts++;
    if (isApply)
      await prisma.post.update({
        where: { id: post.id },
        data: { featuredImageUrl },
      });
  }

  for (const row of postBodies) {
    const body = row.body as TiptapNode;
    if (!body || !rewriteBody(body)) continue;
    counts.postBodies++;
    if (isApply)
      await prisma.postTranslation.update({
        where: { id: row.id },
        data: { body: body as unknown as Prisma.InputJsonValue },
      });
  }

  for (const row of pageBodies) {
    const body = row.body as TiptapNode;
    if (!body || !rewriteBody(body)) continue;
    counts.pageBodies++;
    if (isApply)
      await prisma.pageTranslation.update({
        where: { id: row.id },
        data: { body: body as unknown as Prisma.InputJsonValue },
      });
  }

  for (const category of categories) {
    const featuredImageUrl = swap(category.featuredImageUrl);
    const iconUrl = swap(category.iconUrl);
    if (!featuredImageUrl && !iconUrl) continue;
    counts.categories++;
    if (isApply)
      await prisma.category.update({
        where: { id: category.id },
        data: {
          ...(featuredImageUrl ? { featuredImageUrl } : {}),
          ...(iconUrl ? { iconUrl } : {}),
        },
      });
  }

  for (const author of authors) {
    const avatarUrl = swap(author.avatarUrl);
    if (!avatarUrl) continue;
    counts.authors++;
    if (isApply)
      await prisma.author.update({
        where: { id: author.id },
        data: { avatarUrl },
      });
  }

  console.log(counts);
  console.log(
    isApply
      ? "\nDone. Publish anything, or restart the web app, to clear its cached pages."
      : "\nDry run — pass --apply to write these changes.",
  );

  await prisma.$disconnect();
}

void main();
