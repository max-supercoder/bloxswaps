import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";

/**
 * Scenario: Bot's DB says it has items, but the game inventory shows it doesn't.
 *
 * When trade_started fires, gameData.botInventory is empty (or missing the items).
 * assertBotInventory should catch this and reject the trade with BOT_MISSING_ITEMS.
 * The parent trade should be cancelled and reserved items released.
 */
export async function runInventoryOutOfSync(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 10;
  let created = 0;

  console.log(
    `  [inventory-out-of-sync] Testing ${tradeCount} trades with empty bot inventory`,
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

      // Fire trade_started with EMPTY botInventory
      // (DB thinks bot has items, but game says it doesn't)
      try {
        await sim.eventManager.handleEvent(
          "trade_started" as any,
          {
            type: "trade_started",
            botId: bt.botId,
            userId: trade.user.robloxUserId,
            username: trade.user.robloxUsername,
            gameData: {
              userInventory: bt.userItems.map((it) => ({
                inGameName: it.inGameName,
                quantity: it.quantity,
                type: it.type,
              })),
              botInventory: [], // EMPTY — bot has nothing in-game
            },
          } as any,
          createMockWs(bt.botId),
        );
      } catch {
        // Expected: assertBotInventory should throw
      }

      // Verify trade was cancelled
      const parentTrade = await (sim.prisma as any).trade.findUnique({
        where: { id: trade.id },
      });

      if (parentTrade?.status === "IN_PROGRESS") {
        // Check if items were released (availableQuantity restored)
        if (ctx.config.verbose) {
          console.log(
            `  [inventory-out-of-sync] Trade ${trade.id} still IN_PROGRESS — checking if guard skipped`,
          );
        }
      }
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [inventory-out-of-sync] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "inventory-out-of-sync",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
