import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: Two concurrent completeBotTrade calls for the same BotTrade.
 *
 * Tests the DB-level guard: updateMany WHERE status != COMPLETED returns count=0
 * on the second call, preventing double balance settlement.
 *
 * This bypasses the per-bot queue to test the DB guard directly.
 */
export async function runDoubleSettlement(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 10;
  let created = 0;

  console.log(
    `  [double-settlement] Testing ${tradeCount} trades with concurrent completeBotTrade`,
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(sim.prisma as any, seeded);
      created++;
      const bt = trade.botTrades[0];

      // Run through trade_started (needed so DB state is correct)
      const partial = buildPartialSequence(trade, "trade_updated");
      await replaySequence(sim, partial);

      // Call completeBotTrade concurrently (bypasses queue — tests DB guard)
      const results = await Promise.allSettled([
        sim.tradeService.completeBotTrade(bt.id, bt.botId),
        sim.tradeService.completeBotTrade(bt.id, bt.botId),
      ]);

      // Both should succeed (second is a no-op)
      const failures = results.filter((r) => r.status === "rejected");
      if (failures.length > 0) {
        console.log(
          `  [double-settlement] Unexpected failure in concurrent completion: ${
            (failures[0] as PromiseRejectedResult).reason
          }`,
        );
      }

      // Verify only ONE balance transaction exists
      const txns = await (sim.prisma as any).siteBalanceTransaction.count({
        where: { botTradeId: bt.id, reason: "TRADE" },
      });
      if (txns > 1) {
        console.log(
          `  [double-settlement] BUG: BotTrade#${bt.id} has ${txns} balance transactions (expected 1)`,
        );
      }

      // Clean up bot state
      sim.gameSessionManager.clearBotTrade(bt.botId, bt.id);
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [double-settlement] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "double-settlement",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
