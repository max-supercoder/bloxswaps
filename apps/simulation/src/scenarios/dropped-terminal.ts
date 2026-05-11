import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: trade_completed never arrives — timeout must clean up.
 *
 * We run through trade_started + trade_updated + trade_accept_requested,
 * then do NOT fire trade_completed or trade_cancelled.
 * The TradeTimeoutService should cancel the trade after the timeout period.
 *
 * Note: The timeout is based on item count and is typically 60-120s.
 * For the simulation we create trades but don't wait for the real timeout.
 * Instead, we verify the trade is still IN_PROGRESS immediately, then
 * manually trigger the timeout path.
 */
export async function runDroppedTerminal(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 5;
  let created = 0;

  console.log(
    `  [dropped-terminal] Creating ${tradeCount} trades that never complete`,
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      created++;

      // Run through accept — trade is now fully in progress
      const partial = buildPartialSequence(trade, "trade_completed");
      await replaySequence(sim, partial);

      // Verify trade is IN_PROGRESS in DB
      const bt = trade.botTrades[0];
      const dbTrade = await (sim.prisma as any).botTrade.findUnique({
        where: { id: bt.id },
      });
      if (dbTrade?.status !== "IN_PROGRESS") {
        console.log(
          `  [dropped-terminal] WARNING: BT#${bt.id} is ${dbTrade?.status}, expected IN_PROGRESS`,
        );
      }

      // Simulate what the timeout task does:
      // 1. Cancel the trade via cancelEntireTrade
      // 2. Clear bot state
      const cancelResult = await sim.tradeService.cancelEntireTrade(
        trade.id,
        "BOT_TIMEOUT" as any,
      );

      if (cancelResult.cancelledCount > 0) {
        // Clear bot trade state (like the timeout handler does)
        sim.gameSessionManager.clearBotTrade(bt.botId, bt.id);
      }
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [dropped-terminal] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "dropped-terminal",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
