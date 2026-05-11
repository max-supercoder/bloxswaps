import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: Clear all in-memory state (simulating API restart),
 * then fire trade_completed events.
 *
 * The trade_completed handler's resolveTradeState should recover via
 * DB fallback (priority 2: botTradeId lookup, or priority 3: userId + items).
 * Discord alerts should fire for recovery events.
 */
export async function runApiRestartRecovery(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 5;
  let created = 0;

  console.log(
    `  [api-restart-recovery] Setting up ${tradeCount} trades, then wiping state`,
  );

  const trades = [];

  // Phase 1: Create trades and run through trade_accept_requested
  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      created++;
      trades.push(trade);

      // Run through accept (sets in-memory state fully)
      const partial = buildPartialSequence(trade, "trade_completed");
      await replaySequence(sim, partial);
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [api-restart-recovery] Trade setup failed: ${err}`);
      }
    }
  }

  console.log(
    `  [api-restart-recovery] Wiping in-memory state (simulating restart)`,
  );

  // Phase 2: SIMULATE RESTART — clear ALL in-memory state
  const gsmAny = sim.gameSessionManager as any;
  if (gsmAny.botStates) gsmAny.botStates.clear();
  if (gsmAny.tradeHistory) gsmAny.tradeHistory.clear();

  // Re-create bot states (on_connect would normally do this)
  for (const botId of seeded.botIds) {
    sim.gameSessionManager.createBotState(botId);
  }

  console.log(
    `  [api-restart-recovery] Firing trade_completed for ${trades.length} trades`,
  );

  // Phase 3: Fire trade_completed for each — must recover from DB
  for (const trade of trades) {
    for (const bt of trade.botTrades) {
      const userItems = bt.userItems.map((i) => ({
        name: i.inGameName,
        quantity: i.quantity,
        category: i.type,
      }));
      const botItems = bt.appItems.map((i) => ({
        name: i.inGameName,
        quantity: i.quantity,
        category: i.type,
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
      } catch (err) {
        if (ctx.config.verbose) {
          console.log(
            `  [api-restart-recovery] Completion failed for BT#${bt.id}: ${err}`,
          );
        }
      }
    }
  }

  await sleep(500);

  // Check recovery notifications
  const recoveryNotifications = sim.notifications.calls.filter(
    (c) => c.message.includes("Recovery") || c.message.includes("recovery"),
  );
  console.log(
    `  [api-restart-recovery] Recovery notifications: ${recoveryNotifications.length}`,
  );

  return {
    name: "api-restart-recovery",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
