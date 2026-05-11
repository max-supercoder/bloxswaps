import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: get_inventory_quantities response delayed past the 5s settlement timeout.
 *
 * When trade_cancelled fires and assessTradeSettlement calls get_inventory_quantities,
 * we delay the response for 6 seconds. The 5s SETTLEMENT_VERIFICATION_TIMEOUT_MS
 * should cause the handler to fall through to "verification_failed" → cancel.
 *
 * This tests whether the system correctly handles slow Lua responses without
 * getting stuck or producing incorrect state.
 */
export async function runSlowInventory(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, interceptor } = ctx;
  const tradeCount = 10;
  let created = 0;

  console.log(
    `  [slow-inventory] Testing ${tradeCount} trades with 6s inventory delay`,
  );

  // Install chaos: delay get_inventory_quantities by 6 seconds
  interceptor.setChaosHandler(
    "get_inventory_quantities",
    async (_botId, _action, _data, _timeout) => {
      await sleep(6000);
      // Return valid response, but too late for the 5s timeout
      return {
        success: true,
        type: "bot_action_response",
        data: { action: "get_inventory_quantities", quantities: {} },
      };
    },
  );

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(
        sim.apiTradeService,
        sim.prisma as any,
        seeded,
      );
      created++;

      // Run through trade_started (sets up in-memory state)
      const partial = buildPartialSequence(trade, "trade_updated");
      await replaySequence(sim, partial);

      // Now fire trade_cancelled — this triggers assessTradeSettlement
      // which calls get_inventory_quantities (delayed 6s)
      const bt = trade.botTrades[0];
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
        // Expected: handler may throw after timeout
      }
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [slow-inventory] Trade ${i} failed: ${err}`);
      }
    }
  }

  // Cleanup chaos handler
  interceptor.clearChaosHandlers();

  // Wait for delayed responses to resolve
  await sleep(2000);

  return {
    name: "slow-inventory",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
