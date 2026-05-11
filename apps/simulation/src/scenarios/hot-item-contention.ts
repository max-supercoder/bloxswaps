import type { ScenarioContext, ScenarioResult } from "../runner";
import { sleep } from "../runner";
import {
  createContentionStats,
  printContentionReport,
  recordFailure,
} from "../trade/contention-tracker";
import { createSimulatedTrade } from "../trade/create-trade";

/**
 * Scenario: Many concurrent trades racing for the SAME hot items.
 *
 * Post-merge this exercises the Lua `allocate_trade.lua` allocator under
 * contention rather than `ItemDetails.updateMany WHERE availableQuantity >= X`
 * (those columns were dropped). Tests:
 * - Lua atomicity vs concurrent in_progress_app increments on the same item
 * - Allocator's load-balancing under hot-item pressure (`bots:load` ZSET)
 * - Failure mode: trades should fail-fast with "Insufficient available
 *   inventory" rather than over-allocate
 *
 * Design:
 * - Compute "hot" items as the top 3 by Redis bot inventory sum
 * - Launch N concurrent trades all targeting one of those 3 items
 * - Verify Redis post-state: no negative inventory or in_progress hashes
 */
export async function runHotItemContention(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, config } = ctx;

  // Pick top 3 items by aggregate bot inventory (Postgres snapshot mirrors
  // what's in Redis post-seed).
  const stocks = await sim.prisma.botInventory.groupBy({
    by: ["itemDetailsId"],
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 3,
  });

  if (stocks.length === 0) {
    console.log("  [hot-item-contention] No items with stock available");
    return {
      name: "hot-item-contention",
      tradesCreated: 0,
      tradesCompleted: 0,
      tradesCancelled: 0,
    };
  }

  const hotItemIds = stocks.map((s) => s.itemDetailsId);
  const itemMeta = await sim.prisma.itemDetails.findMany({
    where: { id: { in: hotItemIds } },
    select: { id: true, inGameName: true },
  });
  const nameById = new Map(itemMeta.map((i) => [i.id, i.inGameName]));
  const totalStock = stocks.reduce((sum, s) => sum + (s._sum.quantity ?? 0), 0);
  const concurrency = 30;

  console.log(
    `  [hot-item-contention] ${concurrency} concurrent trades racing for ${hotItemIds.length} hot items (total stock: ${totalStock})`,
  );
  console.log(
    `  [hot-item-contention] Hot items: ${stocks.map((s) => `${nameById.get(s.itemDetailsId)}(${s._sum.quantity})`).join(", ")}`,
  );

  const stats = createContentionStats();

  const promises = Array.from({ length: concurrency }, async (_, i) => {
    stats.totalAttempts++;
    const targetItem = hotItemIds[i % hotItemIds.length];
    const start = performance.now();
    try {
      await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
        {
          forceReceiveItemIds: [targetItem],
          forceReceiveQuantity: 1,
        },
      );
      stats.transactionDurations.push(performance.now() - start);
      stats.successes++;
    } catch (err) {
      recordFailure(stats, err);
      if (config.verbose) {
        const msg = err instanceof Error ? err.message : String(err);
        console.log(
          `  [hot-item-contention] Trade ${i} failed: ${msg.slice(0, 100)}`,
        );
      }
    }
  });

  await Promise.all(promises);
  await sleep(200);

  printContentionReport("hot-item", stats);

  // Post-state: walk the Redis snapshot and report on the hot items. Negative
  // inventory or in_progress reservations means the allocator double-spent.
  const snapshot = await sim.redis.fetchBotInventories();
  console.log(`  Final hot-item state (Redis):`);
  for (const itemId of hotItemIds) {
    let inventory = 0;
    let inProgressApp = 0;
    let negative = false;
    for (const bot of Object.values(snapshot)) {
      const inv = bot.inventory[itemId] ?? 0;
      const ipa = bot.inProgressApp[itemId] ?? 0;
      inventory += inv;
      inProgressApp += ipa;
      if (inv < 0 || ipa < 0) negative = true;
    }
    console.log(
      `    ${nameById.get(itemId)}: inventory=${inventory} in_progress_app=${inProgressApp}`,
    );
    if (negative) {
      console.log(
        `    !!! NEGATIVE Redis state for ${nameById.get(itemId)} — Lua atomicity broken !!!`,
      );
    }
  }
  console.log("");

  return {
    name: "hot-item-contention",
    tradesCreated: stats.successes,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
