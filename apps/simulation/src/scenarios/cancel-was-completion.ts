import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: trade_cancelled fires but items actually moved (trade settled in-game).
 *
 * We configure get_inventory_quantities to return quantities showing
 * the bot gained user items and lost bot items (indicating settlement happened).
 * assessTradeSettlement should detect "trade_settled" and route to completion.
 */
export async function runCancelWasCompletion(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, interceptor } = ctx;
  const tradeCount = 10;
  let created = 0;

  console.log(
    `  [cancel-was-completion] Testing ${tradeCount} trades where cancel was actually completion`,
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      created++;
      const bt = trade.botTrades[0];

      // Run through trade_started + trade_updated (state is set with inventory snapshots)
      const partial = buildPartialSequence(trade, "trade_accept_requested");
      await replaySequence(sim, partial);

      // Get the current trade state to build settled quantities
      const tradeState = sim.gameSessionManager.getBotState(
        bt.botId,
      )?.currentTrade;
      if (!tradeState) {
        if (ctx.config.verbose) {
          console.log(
            `  [cancel-was-completion] No trade state for bot ${bt.botId}`,
          );
        }
        continue;
      }

      // Configure interceptor to return inventory showing settlement happened
      // Bot gained user items (quantity increased) and lost bot items (quantity decreased)
      interceptor.setChaosHandler(
        "get_inventory_quantities",
        async (_botId, _action, data) => {
          const quantities: Record<string, number> = {};
          const requestedItems = (data as any)?.items as
            | Array<{ name: string; category: string }>
            | undefined;

          if (requestedItems && tradeState.gameData?.botInventory) {
            for (const item of requestedItems) {
              const key = `${item.name}:${item.category}`;

              // Find initial quantity from snapshot
              const initial = tradeState.gameData.botInventory.find(
                (inv: any) =>
                  (inv.inGameName ?? inv.name) === item.name &&
                  (inv.type ?? inv.category) === item.category,
              );
              const initialQty = initial?.quantity ?? 0;

              // Check if this is a user item (bot should have gained it)
              const isUserItem = tradeState.expectedItems.some(
                (ei: any) =>
                  ei.name === item.name && ei.category === item.category,
              );
              // Check if this is a bot item (bot should have lost it)
              const isBotItem = tradeState.expectedBotItems.some(
                (ei: any) =>
                  ei.name === item.name && ei.category === item.category,
              );

              if (isUserItem) {
                // Bot gained this item
                const expectedGain =
                  tradeState.expectedItems.find(
                    (ei: any) => ei.name === item.name,
                  )?.quantity ?? 0;
                quantities[key] = initialQty + expectedGain;
              } else if (isBotItem) {
                // Bot lost this item
                const expectedLoss =
                  tradeState.expectedBotItems.find(
                    (ei: any) => ei.name === item.name,
                  )?.quantity ?? 0;
                quantities[key] = Math.max(0, initialQty - expectedLoss);
              } else {
                quantities[key] = initialQty;
              }
            }
          }

          return {
            success: true,
            type: "bot_action_response",
            data: { action: "get_inventory_quantities", quantities },
          };
        },
      );

      // Fire trade_cancelled — settlement verification should detect items moved
      try {
        await sim.eventManager.handleEvent(
          "trade_cancelled" as any,
          {
            type: "trade_cancelled",
            botId: bt.botId,
            botTradeId: bt.id,
          } as any,
          createMockWs(bt.botId),
        );
      } catch {
        // May throw if completion fails
      }

      interceptor.clearChaosHandlers();
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [cancel-was-completion] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "cancel-was-completion",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
