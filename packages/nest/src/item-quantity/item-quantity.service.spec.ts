import type { BotInventoriesSnapshot } from "@bloxswaps/redis";
import { describe, expect, it } from "vitest";
import type { PubSubService } from "../pubsub/pubsub.service";
import type { RedisService } from "../redis/redis.service";
import { ItemQuantityService } from "./item-quantity.service";

// A single bot's contribution to a snapshot; only the item(s) under test need entries.
const bot = (
  isLive: boolean,
  inventory: Record<string, number> = {},
  inProgressApp: Record<string, number> = {},
  inProgressUser: Record<string, number> = {},
): BotInventoriesSnapshot[string] => ({
  inventory,
  inProgressApp,
  inProgressUser,
  isLive,
});

// Build the service with a redis stub that returns the given snapshot. pubSub is never touched by
// the quantity path, so an empty object suffices.
const withSnapshot = (snapshot: BotInventoriesSnapshot) =>
  new ItemQuantityService(
    { fetchBotInventories: async () => snapshot } as unknown as RedisService,
    {} as PubSubService,
  );

const ITEM = { id: "sword", stockLimit: 20 };
const quantitiesFor = async (snapshot: BotInventoriesSnapshot) =>
  (await withSnapshot(snapshot).getFullQuantities([ITEM]))[ITEM.id];

describe("getFullQuantities", () => {
  it("counts an offline bot's stock in inventory but not in sellable", async () => {
    const q = await quantitiesFor({
      live: bot(true, { sword: 3 }),
      offline: bot(false, { sword: 5 }),
    });
    expect(q.inventoryQuantity).toBe(8); // both bots
    expect(q.inventoryQuantityOnline).toBe(3); // live bot only
    expect(q.appAvailableQuantity).toBe(3); // live bot only
    expect(q.userAvailableQuantity).toBe(12); // 20 - (8 in inventory + 0 inbound)
  });

  it("clamps per-bot sellable at zero when in-progress-app exceeds inventory", async () => {
    // A bot mid-sale can owe out more than it currently holds; it must contribute 0, not negative.
    const q = await quantitiesFor({ a: bot(true, { sword: 2 }, { sword: 5 }) });
    expect(q.appAvailableQuantity).toBe(0);
    expect(q.inProgressAppQuantity).toBe(5);
    expect(q.inventoryQuantity).toBe(2);
    expect(q.inventoryQuantityOnline).toBe(2); // the clamp must not hide stock the bot holds
  });

  it("tracks online inventory when an over-committed bot goes offline", async () => {
    // Both snapshots agree on every other number, so inventoryQuantityOnline is the only thing
    // separating "stock is live but unsellable" from "stock is stranded on a dead bot".
    const live = await quantitiesFor({
      a: bot(true, { sword: 2 }, { sword: 5 }),
    });
    const offline = await quantitiesFor({
      a: bot(false, { sword: 2 }, { sword: 5 }),
    });

    expect(offline.inventoryQuantityOnline).toBe(0);
    expect(live.inventoryQuantityOnline).toBe(2);
    expect({ ...live, inventoryQuantityOnline: 0 }).toEqual(offline);
  });

  it("clamps headroom at zero when holdings plus inbound exceed the stock limit", async () => {
    const q = await quantitiesFor({
      a: bot(true, { sword: 15 }, {}, { sword: 10 }),
    });
    expect(q.userAvailableQuantity).toBe(0); // 20 - (15 + 10) would be negative
    expect(q.appAvailableQuantity).toBe(15);
    expect(q.inProgressUserQuantity).toBe(10);
  });

  it("sums every component across multiple live bots", async () => {
    const q = await quantitiesFor({
      a: bot(true, { sword: 4 }, { sword: 1 }, { sword: 2 }),
      b: bot(true, { sword: 6 }, {}, { sword: 3 }),
    });
    expect(q).toEqual({
      inventoryQuantity: 10, // 4 + 6
      inventoryQuantityOnline: 10, // both bots live
      inProgressAppQuantity: 1, // 1 + 0
      inProgressUserQuantity: 5, // 2 + 3
      appAvailableQuantity: 9, // (4-1) + (6-0)
      userAvailableQuantity: 5, // 20 - (10 + 5)
    });
  });

  it("reports an empty snapshot as full headroom and no stock", async () => {
    const q = await quantitiesFor({});
    expect(q).toEqual({
      inventoryQuantity: 0,
      inventoryQuantityOnline: 0,
      inProgressAppQuantity: 0,
      inProgressUserQuantity: 0,
      appAvailableQuantity: 0,
      userAvailableQuantity: 20, // whole stock limit is open
    });
  });
});

describe("getQuantities", () => {
  it("exposes only the two published fields, never the raw components", async () => {
    const svc = withSnapshot({ a: bot(true, { sword: 3 }, { sword: 1 }) });
    const q = (await svc.getQuantities([ITEM]))[ITEM.id];
    expect(Object.keys(q).sort()).toEqual([
      "appAvailableQuantity",
      "userAvailableQuantity",
    ]);
  });
});
