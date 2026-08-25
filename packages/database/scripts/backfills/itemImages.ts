import { type ItemDetails, PrismaClient } from "../../generated/client";

// Re-resolves ItemDetails.image against Roblox's current thumbnails API.
//
// The seed data in item-details-seed.json carries two kinds of unusable image value: the
// retired `www.roblox.com/Thumbs/Asset.ashx` endpoint (now a 404 HTML page) and Roblox's
// internal `rbxassetid://` / `rbxthumb://` schemes, which only resolve inside Studio. Both
// render as a broken image in any browser. Prod stores resolved tr.rbxcdn.com URLs instead,
// which is why only local dev looks wrong.
//
// Every item already carries an assetId, so the current thumbnails endpoint can resolve the
// lot in batches. Idempotent: rows already pointing at the CDN are skipped, so a re-run only
// picks up whatever is still broken or has since expired.
//
// Point DATABASE_URL at the dev or sim DB. Always dry-run first.
//
//   pnpm tsx scripts/backfills/itemImages.ts --dry-run
//   pnpm tsx scripts/backfills/itemImages.ts

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes("--dry-run");

const THUMBNAILS_URL = "https://thumbnails.roblox.com/v1/assets";
// Matches the size prod stores, so backfilled rows are indistinguishable from scraped ones
const THUMBNAIL_SIZE = "250x250";
// The endpoint accepts a batch of ids per call; 100 keeps URLs well short of any length limit
const BATCH_SIZE = 100;
// The API rate-limits well below what it will accept in a burst, so pace the batches and
// back off when it pushes back rather than failing the whole run
const BATCH_DELAY_MS = 1500;
const MAX_RETRIES = 5;
const RETRY_BASE_MS = 2000;
// Already-resolved rows look like this, and are left alone
const RESOLVED_PREFIX = "https://tr.rbxcdn.com";

type ThumbnailEntry = {
  targetId: number;
  state: string;
  imageUrl: string;
};

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    batches.push(items.slice(i, i + size));
  }
  return batches;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * GET with exponential backoff on rate limiting.
 *
 * The thumbnails API accepts a burst of a few hundred assets and then starts returning 429,
 * which is why a fixed inter-batch delay isn't enough on its own. Honours `Retry-After` when
 * the response carries it, otherwise doubles the wait each attempt.
 */
async function fetchWithBackoff(url: string) {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response;

    if (response.status !== 429 || attempt === MAX_RETRIES) {
      throw new Error(
        `Thumbnails API returned ${response.status} after ${attempt + 1} attempt(s)`,
      );
    }

    const retryAfter = Number(response.headers.get("retry-after"));
    const wait = retryAfter ? retryAfter * 1000 : RETRY_BASE_MS * 2 ** attempt;
    console.log(`    rate limited, retrying in ${wait}ms`);
    await delay(wait);
  }

  throw new Error("Unreachable: retry loop exited without returning");
}

/**
 * Resolve one batch of asset ids to CDN thumbnail URLs.
 *
 * Only `Completed` entries are returned — `Pending` means Roblox is still rendering the
 * thumbnail and `Error` means it can't, and writing either one's (empty) url would swap a
 * broken image for a different broken image.
 */
async function resolveBatch(assetIds: ItemDetails["assetId"][]) {
  const url = `${THUMBNAILS_URL}?assetIds=${assetIds.join(",")}&size=${THUMBNAIL_SIZE}&format=Png`;
  const response = await fetchWithBackoff(url);
  const { data } = (await response.json()) as { data: ThumbnailEntry[] };

  const resolved = new Map<ItemDetails["assetId"], ItemDetails["image"]>();
  const unresolved: ThumbnailEntry[] = [];

  for (const entry of data) {
    if (entry.state === "Completed" && entry.imageUrl) {
      resolved.set(String(entry.targetId), entry.imageUrl);
      continue;
    }
    unresolved.push(entry);
  }

  return { resolved, unresolved };
}

async function main() {
  console.log(DRY_RUN ? "=== DRY RUN ===" : "=== BACKFILLING ===");
  console.log(
    `Target: ${process.env.DATABASE_URL?.replace(/\/\/[^@]*@/, "//***@")}`,
  );

  const items = await prisma.itemDetails.findMany({
    where: { NOT: { image: { startsWith: RESOLVED_PREFIX } } },
    select: { id: true, assetId: true, displayName: true },
  });

  const resolvable = items.filter((item) => item.assetId);
  const missingAssetId = items.length - resolvable.length;

  console.log(
    `\n${items.length} items need a thumbnail; ${resolvable.length} have an assetId to resolve with.`,
  );
  if (missingAssetId) {
    console.log(`${missingAssetId} have no assetId and will be skipped.`);
  }

  if (DRY_RUN) {
    console.log(
      `\nWould call the thumbnails API ${Math.ceil(resolvable.length / BATCH_SIZE)} times and update up to ${resolvable.length} rows.`,
    );
    console.log("Re-run without --dry-run to execute.");
    await prisma.$disconnect();
    return;
  }

  let updated = 0;
  const failed: string[] = [];
  const batches = chunk(resolvable, BATCH_SIZE);

  for (const [index, batch] of batches.entries()) {
    const { resolved, unresolved } = await resolveBatch(
      batch.map((item) => item.assetId),
    );

    // One statement per distinct URL rather than per item — updateMany can't set different
    // values in a single call, but items sharing an asset share a thumbnail.
    await prisma.$transaction(
      [...resolved].map(([assetId, image]) =>
        prisma.itemDetails.updateMany({ where: { assetId }, data: { image } }),
      ),
    );

    const hits = batch.filter((item) => resolved.has(item.assetId));
    updated += hits.length;
    failed.push(
      ...batch
        .filter((item) => !resolved.has(item.assetId))
        .map((item) => `${item.displayName} (asset ${item.assetId})`),
    );

    console.log(
      `  batch ${index + 1}/${batches.length}: ${hits.length}/${batch.length} resolved${
        unresolved.length ? ` (${unresolved.length} not ready)` : ""
      }`,
    );

    if (index < batches.length - 1) await delay(BATCH_DELAY_MS);
  }

  console.log(`\n=== Done ===`);
  console.log(`Updated: ${updated}`);
  console.log(`Unresolved: ${failed.length}`);
  // Name them: a partial backfill that reports only a total reads as a clean success
  for (const item of failed.slice(0, 20)) console.log(`  - ${item}`);
  if (failed.length > 20) console.log(`  ... and ${failed.length - 20} more`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
