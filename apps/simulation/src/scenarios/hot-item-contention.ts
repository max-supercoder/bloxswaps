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
 * Tests:
 * - `ItemDetails.updateMany WHERE availableQuantity >= X` row-lock contention
 * - Deadlocks between transactions locking rows in different orders
 * - Serialization failures under load
 * - Transaction timeout (10s) under extreme contention
 * - Accuracy of `getBotsOrderedByLoad` under concurrent writes
 *
 * Design:
 * - Pick 3 popular items with limited stock
 * - Launch N concurrent trades all trying to receive one of those 3 items
 * - Expected: most succeed, some fail with "no longer available", deadlocks are rare
 *   but possible. If we see >5% deadlock rate, that's a real prod concern.
 */
export async function runHotItemContention(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, config } = ctx;

  // Pick the 3 highest-stock items to be "hot"
  const itemsWithStock = await (sim.prisma as any).itemDetails.findMany({
    where: { availableQuantity: { gt: 0 } },
    orderBy: { availableQuantity: "desc" },
    take: 3,
  });

  if (itemsWithStock.length === 0) {
    console.log("  [hot-item-contention] No items with stock available");
    return {
      name: "hot-item-contention",
      tradesCreated: 0,
      tradesCompleted: 0,
      tradesCancelled: 0,
    };
  }

  const hotItemIds = itemsWithStock.map((i: any) => i.id);
  const totalStock = itemsWithStock.reduce(
    (sum: number, i: any) => sum + i.availableQuantity,
    0,
  );
  const concurrency = 30; // 30 concurrent trades racing

  console.log(
    `  [hot-item-contention] ${concurrency} concurrent trades racing for ${hotItemIds.length} hot items (total stock: ${totalStock})`,
  );
  console.log(
    `  [hot-item-contention] Hot items: ${itemsWithStock.map((i: any) => `${i.inGameName}(${i.availableQuantity})`).join(", ")}`,
  );

  const stats = createContentionStats();

  // Launch all trade creations concurrently
  const promises = Array.from({ length: concurrency }, async (_, i) => {
    stats.totalAttempts++;
    // Each trade targets ONE of the hot items (rotating)
    const targetItem = hotItemIds[i % hotItemIds.length];
    const start = performance.now();
    try {
      await createSimulatedTrade(sim.prisma as any, seeded, {
        forceReceiveItemIds: [targetItem],
        forceReceiveQuantity: 1,
      });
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

  // Now check final availableQuantity vs what it should be
  const finalItems = await (sim.prisma as any).itemDetails.findMany({
    where: { id: { in: hotItemIds } },
  });
  console.log(`  Final item state:`);
  for (const item of finalItems) {
    const original = itemsWithStock.find((i: any) => i.id === item.id);
    const consumed =
      (original?.availableQuantity ?? 0) - item.availableQuantity;
    console.log(
      `    ${item.inGameName}: ${item.availableQuantity}/${original?.availableQuantity} (consumed ${consumed})`,
    );
    if (item.availableQuantity < 0) {
      console.log(`    !!! NEGATIVE availableQuantity — guard failed !!!`);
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
