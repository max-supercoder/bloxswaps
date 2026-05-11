import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildHappyPathSequence } from "../trade/event-sequence";

/**
 * Scenario: User goes to bot-2 (executionOrder=2) before bot-1 (executionOrder=1).
 *
 * assertExecutionOrder should reject the wrong-bot trade_started without
 * killing the parent trade. Then the user goes to the correct bot and
 * completes successfully.
 */
export async function runOutOfOrderMultiBot(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 5;
  let created = 0;

  console.log(
    `  [out-of-order-multibot] Testing ${tradeCount} multi-bot trades with wrong order`,
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      // Create a 2-bot trade
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
        {
          receiveItemCount: 3, // More items = more likely to span bots
        },
      );

      if (trade.botTrades.length < 2) {
        // Single-bot trade — skip (can't test out-of-order)
        if (ctx.config.verbose) {
          console.log(`  [out-of-order-multibot] Skipping single-bot trade`);
        }
        continue;
      }

      created++;

      // Phase 1: Go to WRONG bot first (bot at executionOrder=2)
      const wrongBot = trade.botTrades[1]; // Second bot
      const rightBot = trade.botTrades[0]; // First bot

      console.log(
        `  [out-of-order-multibot] Trade ${i}: wrong=${wrongBot.botId} right=${rightBot.botId}`,
      );

      try {
        await sim.eventManager.handleEvent(
          "trade_started" as any,
          {
            type: "trade_started",
            botId: wrongBot.botId,
            userId: trade.user.robloxUserId,
            username: trade.user.robloxUsername,
            gameData: { userInventory: [], botInventory: [] },
          } as any,
          createMockWs(wrongBot.botId),
        );
      } catch {
        // Expected: assertExecutionOrder rejects
      }

      // Verify parent trade is still IN_PROGRESS (not cancelled)
      const parentTrade = await (sim.prisma as any).trade.findUnique({
        where: { id: trade.id },
      });
      if (parentTrade?.status !== "IN_PROGRESS") {
        console.log(
          `  [out-of-order-multibot] BUG: Parent trade ${trade.id} is ${parentTrade?.status} after wrong-bot rejection!`,
        );
      }

      // Phase 2: Go to CORRECT bot and complete the entire trade
      const correctSteps = buildHappyPathSequence(
        trade,
        ctx.config.stepDelayMs,
      );
      await replaySequence(sim, correctSteps);
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [out-of-order-multibot] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "out-of-order-multibot",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
