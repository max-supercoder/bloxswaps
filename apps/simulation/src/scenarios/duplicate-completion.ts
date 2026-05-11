import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildHappyPathSequence } from "../trade/event-sequence";

/**
 * Scenario: Same trade_completed fires twice.
 *
 * After a trade completes normally, fire trade_completed again.
 * The handler should either:
 * - resolveTradeState returns null (already completed) and skip
 * - completeBotTrade's updateMany WHERE status != COMPLETED returns count=0
 *
 * Must verify: only ONE SiteBalanceTransaction exists per BotTrade.
 */
export async function runDuplicateCompletion(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 10;
  let created = 0;

  console.log(
    `  [duplicate-completion] Testing ${tradeCount} trades with duplicate completions`,
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      created++;

      // Complete normally
      const steps = buildHappyPathSequence(trade, ctx.config.stepDelayMs);
      await replaySequence(sim, steps);

      // Fire trade_completed AGAIN for each bot trade
      for (const bt of trade.botTrades) {
        const userItems = bt.userItems.map((it) => ({
          name: it.inGameName,
          quantity: it.quantity,
          category: it.type,
        }));
        const botItems = bt.appItems.map((it) => ({
          name: it.inGameName,
          quantity: it.quantity,
          category: it.type,
        }));

        try {
          await sim.eventManager.handleEvent(
            "trade_completed" as any,
            {
              type: "trade_completed",
              botId: bt.botId,
              botTradeId: bt.id,
              userId: trade.user.robloxUserId,
              receivedItems: userItems,
              tradeItems: { userItems, botItems },
            } as any,
            createMockWs(bt.botId),
          );
        } catch {
          // Expected: handler may detect already-completed and return early
        }
      }
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [duplicate-completion] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "duplicate-completion",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
