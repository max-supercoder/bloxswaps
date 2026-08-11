import { PriceSource, PrismaClient } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ItemService } from "../item/item.service";
import { StatService } from "./stat.service";

// Integration test: proves the numbers the pricing dashboard renders are the numbers in
// item_stock_snapshot, rather than something the bucketing or the time-weighting invented
// along the way. Runs against whatever DATABASE_URL points at, creating and removing its
// own fixture item so it never touches seeded or real rows.
//
//   pnpm --filter @bloxswaps/api test

const prisma = new PrismaClient() as PrismaService;
// getStockHistory never touches ItemService; it only exists for the other stat methods
const statService = new StatService(prisma, {} as ItemService);

const ITEM_ID = "test-stock-history-fixture";
// An item whose only snapshot predates any window we query, i.e. one that has not changed
// in a long time — the case the forward-filled baseline exists for
const STALE_ITEM_ID = "test-stock-history-stale";
const STOCK_LIMIT = 10;
const HOUR_MS = 60 * 60 * 1000;

const hoursAgo = (n: number) => new Date(Date.now() - n * HOUR_MS);

/**
 * Three states across a 24h window, spaced so each lands in its own bucket.
 *
 * Durations run to the following row, and the last runs to now, giving 8h + 8h + 4h. The
 * middle row is a bot outage: stock is still held but none of it is online, so nothing is
 * sellable — which is the case the online split exists to distinguish.
 */
const SNAPSHOTS = [
  {
    capturedAt: hoursAgo(20),
    inventoryQuantity: 5,
    inventoryQuantityOnline: 5,
    appAvailableQuantity: 5,
    userAvailableQuantity: 5,
    inProgressAppQuantity: 0,
    inProgressUserQuantity: 0,
    stockLimit: STOCK_LIMIT,
  },
  {
    capturedAt: hoursAgo(12),
    inventoryQuantity: 5,
    inventoryQuantityOnline: 0,
    appAvailableQuantity: 0,
    userAvailableQuantity: 5,
    inProgressAppQuantity: 0,
    inProgressUserQuantity: 0,
    stockLimit: STOCK_LIMIT,
  },
  {
    capturedAt: hoursAgo(4),
    inventoryQuantity: 3,
    inventoryQuantityOnline: 3,
    appAvailableQuantity: 3,
    userAvailableQuantity: 7,
    inProgressAppQuantity: 0,
    inProgressUserQuantity: 0,
    stockLimit: STOCK_LIMIT,
  },
];

/** Creates a fixture item with one price row, and returns that price's id. */
async function createItem(id: string) {
  await prisma.itemDetails.create({
    data: {
      id,
      inGameName: id,
      displayName: id,
      assetId: "0",
      image: "",
      type: "Knife",
      rarity: "COMMON",
      chroma: false,
      stockLimit: STOCK_LIMIT,
    },
  });

  const price = await prisma.price.create({
    data: {
      itemDetailsId: id,
      source: PriceSource.BLOXSWAPS,
      marketPrice: 100,
      buyPrice: 97.5,
      sellPrice: 102.5,
      createdAt: hoursAgo(24 * 30),
    },
    select: { id: true },
  });
  return price.id;
}

beforeAll(async () => {
  await cleanup();

  const priceId = await createItem(ITEM_ID);
  await prisma.itemStockSnapshot.createMany({
    data: SNAPSHOTS.map((snapshot) => ({
      ...snapshot,
      itemDetailsId: ITEM_ID,
      priceId,
    })),
  });

  const stalePriceId = await createItem(STALE_ITEM_ID);
  await prisma.itemStockSnapshot.create({
    data: {
      itemDetailsId: STALE_ITEM_ID,
      priceId: stalePriceId,
      capturedAt: hoursAgo(24 * 10),
      inventoryQuantity: 4,
      inventoryQuantityOnline: 4,
      appAvailableQuantity: 4,
      userAvailableQuantity: 6,
      inProgressAppQuantity: 0,
      inProgressUserQuantity: 0,
      stockLimit: STOCK_LIMIT,
    },
  });
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

// price_id is RESTRICT, so snapshots go before the price they pin to
async function cleanup() {
  const ids = [ITEM_ID, STALE_ITEM_ID];
  await prisma.itemStockSnapshot.deleteMany({
    where: { itemDetailsId: { in: ids } },
  });
  await prisma.price.deleteMany({ where: { itemDetailsId: { in: ids } } });
  await prisma.itemDetails.deleteMany({ where: { id: { in: ids } } });
}

describe("getStockHistory", () => {
  it("returns the values that are actually in the snapshot rows", async () => {
    const { points } = await statService.getStockHistory(ITEM_ID, 1);

    // Rows are 8h apart and buckets are minutes wide, so none of them merge
    expect(points).toHaveLength(SNAPSHOTS.length);

    for (const [i, snapshot] of SNAPSHOTS.entries()) {
      expect(points[i]).toMatchObject({
        inventoryQuantity: snapshot.inventoryQuantity,
        inventoryQuantityOnline: snapshot.inventoryQuantityOnline,
        appAvailableQuantity: snapshot.appAvailableQuantity,
        userAvailableQuantity: snapshot.userAvailableQuantity,
        stockLimit: snapshot.stockLimit,
      });
    }
  });

  it("carries the price that was live at capture", async () => {
    const { points } = await statService.getStockHistory(ITEM_ID, 1);

    // Decimal, so compare stringified rather than by identity
    expect(String(points[0].marketPrice)).toBe("100");
    expect(String(points[0].buyPrice)).toBe("97.5");
    expect(String(points[0].sellPrice)).toBe("102.5");
  });

  it("weights the summary by elapsed time, not by row count", async () => {
    const { summary } = await statService.getStockHistory(ITEM_ID, 1);

    // The 0-sellable row holds for 8h of the 20h covered. Counting rows would say 1/3.
    expect(summary.stockedOutRatio).toBeCloseTo(8 / 20, 2);
    // Nothing ever fills the limit, so there is no saturation
    expect(summary.saturatedRatio).toBe(0);
    // Fill is (limit - buyable)/limit per row: 0.5 for 8h, 0.5 for 8h, 0.3 for 4h
    expect(summary.avgFillRatio).toBeCloseTo(
      (0.5 * 8 + 0.5 * 8 + 0.3 * 4) / 20,
      2,
    );
  });

  it("carries a baseline point for an item that has not changed inside the window", async () => {
    // The only snapshot is 10 days old, so a 1 day window contains no rows of its own.
    // Without the forward-filled prefix this renders as an empty chart — and an item that
    // never changes is exactly the chronically stuck one worth looking at.
    const { points, summary } = await statService.getStockHistory(
      STALE_ITEM_ID,
      1,
    );

    expect(points).toHaveLength(1);
    expect(points[0]).toMatchObject({
      inventoryQuantity: 4,
      appAvailableQuantity: 4,
      userAvailableQuantity: 6,
    });
    // The state held for the whole window, so fill is a flat (10 - 6) / 10
    expect(summary.avgFillRatio).toBeCloseTo(0.4, 2);
  });
});
