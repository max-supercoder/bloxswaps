import {
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import type { Prisma } from "@bloxswaps/database";
import { prisma } from "@bloxswaps/database/client";
import type { TiptapNode } from "../src/modules/content/tiptap";

// Only images on this host are re-hosted. Anything else is already ours (or deliberately
// external) and is left untouched, which is what makes re-running this safe.
const CONTENTFUL_IMAGE_HOST = "images.ctfassets.net";

// Key prefix inside the bucket, so blog media never collides with anything added later.
const KEY_PREFIX = "blog";

// Browsers and CloudFront both honour this; the objects are immutable because the key contains
// Contentful's asset id, so a year is safe.
const CACHE_CONTROL = "public, max-age=31536000, immutable";

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
};

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set — add it to apps/api/.env`);
  return value;
}

const BUCKET = requireEnv("S3_BUCKET");
const PUBLIC_URL = requireEnv("S3_PUBLIC_URL").replace(/\/+$/, "");

const s3 = new S3Client({
  region: requireEnv("AWS_REGION"),
  credentials: {
    accessKeyId: requireEnv("AWS_ACCESS_KEY_ID"),
    secretAccessKey: requireEnv("AWS_SECRET_ACCESS_KEY"),
  },
});

const isContentfulImage = (url: string | null | undefined): url is string => {
  if (!url) return false;
  try {
    return new URL(url).hostname === CONTENTFUL_IMAGE_HOST;
  } catch {
    return false;
  }
};

/**
 * Contentful serves assets as /{space}/{assetId}/{hash}/{filename}. The asset id plus filename is
 * unique and stable, so the same source image always maps to the same key — which is what lets the
 * script skip work it already did and be re-run without creating duplicates.
 */
function toObjectKey(url: string): string {
  const segments = new URL(url).pathname.split("/").filter(Boolean);
  const filename = decodeURIComponent(segments.at(-1) ?? "image");
  const assetId = segments.at(-3) ?? "asset";
  return `${KEY_PREFIX}/${assetId}/${filename}`;
}

const contentTypeFor = (key: string, fallback: string | null) =>
  CONTENT_TYPES[key.split(".").pop()?.toLowerCase() ?? ""] ??
  fallback ??
  "application/octet-stream";

async function alreadyUploaded(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch {
    return false;
  }
}

/** Downloads from Contentful and uploads to S3, returning the new public URL. */
async function rehost(url: string): Promise<string> {
  const key = toObjectKey(url);
  const publicUrl = `${PUBLIC_URL}/${key}`;

  if (await alreadyUploaded(key)) return publicUrl;

  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Download failed ${response.status} for ${url}`);

  const body = new Uint8Array(await response.arrayBuffer());

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: body,
      ContentType: contentTypeFor(key, response.headers.get("content-type")),
      CacheControl: CACHE_CONTROL,
    }),
  );

  return publicUrl;
}

/** Rewrites every Contentful image src in a Tiptap document in place. */
function rewriteBody(node: TiptapNode, urlMap: Map<string, string>): boolean {
  let changed = false;

  if (node.type === "image" && typeof node.attrs?.src === "string") {
    const replacement = urlMap.get(node.attrs.src);
    if (replacement) {
      node.attrs.src = replacement;
      changed = true;
    }
  }

  for (const child of node.content ?? [])
    if (rewriteBody(child, urlMap)) changed = true;

  return changed;
}

function collectImageSrcs(node: TiptapNode, into: Set<string>) {
  if (node.type === "image" && isContentfulImage(node.attrs?.src as string))
    into.add(node.attrs?.src as string);
  for (const child of node.content ?? []) collectImageSrcs(child, into);
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run");

  const posts = await prisma.post.findMany({
    select: { id: true, featuredImageUrl: true },
  });
  const translations = await prisma.postTranslation.findMany({
    select: { id: true, postId: true, locale: true, body: true },
  });

  // Every distinct source image, gathered before anything is uploaded. The same asset appears in
  // up to 21 locales, so de-duplicating here turns hundreds of nodes into a handful of transfers.
  const sources = new Set<string>();
  for (const post of posts)
    if (isContentfulImage(post.featuredImageUrl))
      sources.add(post.featuredImageUrl);
  for (const translation of translations)
    collectImageSrcs(translation.body as TiptapNode, sources);

  console.log(`posts: ${posts.length}  translations: ${translations.length}`);
  console.log(`distinct Contentful images: ${sources.size}`);

  if (isDryRun) {
    console.log("\n--dry-run: nothing will be uploaded or written\n");
    for (const url of sources)
      console.log(`  ${url}\n    -> ${toObjectKey(url)}`);
    return;
  }

  const urlMap = new Map<string, string>();
  const failures: string[] = [];

  let done = 0;
  for (const url of sources) {
    try {
      urlMap.set(url, await rehost(url));
    } catch (error) {
      failures.push(`${url} — ${(error as Error).message}`);
    }
    done++;
    if (done % 10 === 0 || done === sources.size)
      console.log(`  uploaded ${done}/${sources.size}`);
  }

  let postsUpdated = 0;
  for (const post of posts) {
    const replacement = post.featuredImageUrl
      ? urlMap.get(post.featuredImageUrl)
      : undefined;
    if (!replacement) continue;

    await prisma.post.update({
      where: { id: post.id },
      data: { featuredImageUrl: replacement },
    });
    postsUpdated++;
  }

  let translationsUpdated = 0;
  for (const translation of translations) {
    const body = translation.body as TiptapNode;
    if (!rewriteBody(body, urlMap)) continue;

    await prisma.postTranslation.update({
      where: { id: translation.id },
      data: { body: body as unknown as Prisma.InputJsonValue },
    });
    translationsUpdated++;
  }

  console.log("\n=== re-host report ===");
  console.log(`images uploaded or already present: ${urlMap.size}`);
  console.log(`posts rewritten:                    ${postsUpdated}`);
  console.log(`translations rewritten:             ${translationsUpdated}`);

  if (failures.length) {
    console.log(
      `\nfailed (${failures.length}) — re-run to retry, nothing was rewritten for these:`,
    );
    for (const failure of failures) console.log(`  ${failure}`);
  }

  const remaining = await prisma.post.count({
    where: { featuredImageUrl: { contains: CONTENTFUL_IMAGE_HOST } },
  });
  console.log(`\nposts still pointing at Contentful: ${remaining}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
