import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import {
  createContentionStats,
  printContentionReport,
  recordFailure,
} from "../trade/contention-tracker";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: Many trades settling (completing) at the same time.
 *
 * Tests:
 * - `completeBotTrade` transaction contention on user rows (user.update siteBalance)
 * - `BotInventory` row contention during settleTradeItemQuantitiesOnComplete
 * - `ItemDetails.availableQuantity` contention during inventory settlement
 * - Deadlocks between completion transactions
 *
 * Design:
 * - Create N trades touching overlapping bots and items
 * - Set them all up to accept_requested state sequentially
 * - Fire completeBotTrade for all of them CONCURRENTLY
 * - Measure failures and transaction latency
 */
export async function runConcurrentSettlement(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, config } = ctx;
  const tradeCount = 30;

  console.log(
    `  [concurrent-settlement] Creating ${tradeCount} trades, then settling concurrently`,
  );

  // Phase 1: Create trades sequentially (avoid create contention)
  const trades: any[] = [];
  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      trades.push(trade);

      // Run through accept (but not complete)
      const partial = buildPartialSequence(trade, "trade_completed");
      await replaySequence(sim, partial);
    } catch (err) {
      if (config.verbose) {
        console.log(`  [concurrent-settlement] Setup ${i} failed: ${err}`);
      }
    }
  }

  console.log(
    `  [concurrent-settlement] ${trades.length} trades ready; firing concurrent completions`,
  );

  // Phase 2: Fire completeBotTrade for ALL bot trades concurrently
  // This bypasses the per-bot queue and tests the DB layer directly
  const stats = createContentionStats();

  const completionPromises: Promise<void>[] = [];
  for (const trade of trades) {
    for (const bt of trade.botTrades) {
      completionPromises.push(
        (async () => {
          stats.totalAttempts++;
          const start = performance.now();
          try {
            await sim.tradeService.completeBotTrade(bt.id, bt.botId);
            stats.transactionDurations.push(performance.now() - start);
            stats.successes++;
          } catch (err) {
            recordFailure(stats, err);
          }
        })(),
      );
    }
  }

  await Promise.all(completionPromises);

  // Wait for async settleTradeItemQuantitiesOnComplete to finish
  await sleep(1000);

  printContentionReport("concurrent-settlement", stats);

  // Check for any BotInventory insufficient errors (from the async settlement task)
  const notifications = sim.notifications.calls;
  const settlementFailures = notifications.filter((c) =>
    c.message.includes("Inventory Quantity Settlement Failed"),
  );
  if (settlementFailures.length > 0) {
    console.log(
      `  [concurrent-settlement] ${settlementFailures.length} async settlement task failures (BotInventory invariants)`,
    );
    for (const f of settlementFailures.slice(0, 3)) {
      console.log(`    ${f.message.split("\n")[0]}`);
    }
    console.log("");
  }

  return {
    name: "concurrent-settlement",
    tradesCreated: trades.length,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
