import type { ScenarioContext, ScenarioResult } from "../runner";
import { sleep } from "../runner";
import {
  createContentionStats,
  printContentionReport,
  recordFailure,
} from "../trade/contention-tracker";
import { createSimulatedTrade } from "../trade/create-trade";

/**
 * Scenario: Realistic Zipfian item popularity distribution under concurrent load.
 *
 * In production, ~20% of items account for ~80% of trades (power law).
 * This scenario weights item selection by popularity and runs sustained concurrency.
 *
 * Tests:
 * - How the system handles realistic hot-spot patterns
 * - Whether the `getBotsOrderedByLoad` query scales under concurrent writes
 * - End-to-end transaction latency under realistic load
 */
export async function runZipfianLoad(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, config } = ctx;
  const tradeCount = 100;
  const concurrency = 20;

  // Build Zipfian weights: item[0] is 10x more popular than item[50]
  // Weight formula: 1 / (rank + 1)^alpha, alpha = 1.0 (standard Zipf)
  const sortedItems = [...seeded.items].sort(() => Math.random() - 0.5);
  const weights = sortedItems.map((_, i) => 1 / (i + 1) ** 1.0);
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  function pickWeightedItem(): string {
    let r = Math.random() * totalWeight;
    for (let i = 0; i < sortedItems.length; i++) {
      r -= weights[i];
      if (r <= 0) return sortedItems[i].id;
    }
    return sortedItems[0].id;
  }

  console.log(
    `  [zipfian-load] ${tradeCount} trades, ${concurrency} concurrent, Zipfian item distribution`,
  );
  console.log(
    `  [zipfian-load] Top 5 items will get ${((weights.slice(0, 5).reduce((a, b) => a + b, 0) / totalWeight) * 100).toFixed(0)}% of trades`,
  );

  const stats = createContentionStats();
  const itemHitCounts = new Map<string, number>();

  // Run in batches of `concurrency`
  for (let batch = 0; batch < tradeCount; batch += concurrency) {
    const batchEnd = Math.min(batch + concurrency, tradeCount);
    const promises: Promise<void>[] = [];

    for (let i = batch; i < batchEnd; i++) {
      const targetItemId = pickWeightedItem();
      itemHitCounts.set(
        targetItemId,
        (itemHitCounts.get(targetItemId) ?? 0) + 1,
      );

      promises.push(
        (async () => {
          stats.totalAttempts++;
          const start = performance.now();
          try {
            await createSimulatedTrade(
              sim.apiTradeService,
              sim.prisma as any,
              seeded,
              {
                forceReceiveItemIds: [targetItemId],
                forceReceiveQuantity: 1,
              },
            );
            stats.transactionDurations.push(performance.now() - start);
            stats.successes++;
          } catch (err) {
            recordFailure(stats, err);
          }
        })(),
      );
    }

    await Promise.all(promises);
  }

  await sleep(200);

  printContentionReport("zipfian-load", stats);

  // Show hit distribution (top 5)
  const sortedHits = [...itemHitCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  console.log(`  Top 5 hottest items (by request count):`);
  for (const [id, count] of sortedHits) {
    const item = seeded.items.find((i) => i.id === id);
    const pct = ((count / stats.totalAttempts) * 100).toFixed(0);
    console.log(`    ${item?.inGameName ?? id}: ${count} requests (${pct}%)`);
  }
  console.log("");

  return {
    name: "zipfian-load",
    tradesCreated: stats.successes,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
