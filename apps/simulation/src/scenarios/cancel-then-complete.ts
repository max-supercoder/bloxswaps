import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * HYPOTHESIS: Trade is cancelled, then a late trade_completed arrives and
 * transitions the CANCELLED BotTrade to COMPLETED.
 *
 * Pre-merge this corrupted ItemDetails.availableQuantity/totalQuantity (the
 * release-on-cancel and decrement-on-complete used the same column). Those
 * columns are gone — inventory now lives in Redis hashes. The equivalent
 * corruption now would be:
 *   - `bot:X:in_progress_app[item]` left non-zero after the trade settled
 *     (deallocate ran on cancel, then settle ran on late completion → double-decrement)
 *   - `bot:X:inventory[item]` going negative (settle decrements live inventory
 *     for an APP item that the cancel-path already released back to bots)
 *
 * Flow:
 * 1. Create trade (Lua reserves in_progress_app for the bot)
 * 2. Run trade_started + trade_updated
 * 3. Call cancelEntireTrade (releases the reservations)
 * 4. Fire late trade_completed event (settlement attempts to decrement
 *    inventory + reservation that no longer exists)
 * 5. Walk Redis post-state for negatives or stuck reservations
 */
export async function runCancelThenComplete(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded, config } = ctx;
  const tradeCount = 50;
  let created = 0;

  console.log(
    `  [cancel-then-complete] Testing ${tradeCount} trades with cancel→late completion`,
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

      // Phase 1: trade_started + trade_updated (in-memory state set)
      const partial = buildPartialSequence(trade, "trade_accept_requested");
      await replaySequence(sim, partial);

      // Phase 2: cancel — releases Redis reservations via deallocateTrade
      await sim.tradeService.cancelEntireTrade(trade.id, "PLAYER_LEFT" as any);

      // Phase 3: late completion — settlement path runs against released state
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
        // May throw — settlement might detect already-cancelled state
      }
    } catch (err) {
      if (config.verbose) {
        console.log(`  [cancel-then-complete] Trade ${i} failed: ${err}`);
      }
    }
  }

  // Wait for async settlement tasks to flush
  await sleep(1000);

  // Walk Redis state — any negative inventory or in_progress reservation
  // means the cancel + settle paths double-touched the same key.
  const snapshot = await sim.redis.fetchBotInventories();
  const negativeInventoryItems: string[] = [];
  const negativeInProgressItems: string[] = [];
  let inProgressAppRemaining = 0;
  for (const [botId, bot] of Object.entries(snapshot)) {
    for (const [itemId, qty] of Object.entries(bot.inventory)) {
      if (qty < 0)
        negativeInventoryItems.push(`bot=${botId} item=${itemId} qty=${qty}`);
    }
    for (const [itemId, qty] of Object.entries(bot.inProgressApp)) {
      if (qty < 0)
        negativeInProgressItems.push(`bot=${botId} item=${itemId} qty=${qty}`);
      inProgressAppRemaining += qty > 0 ? qty : 0;
    }
  }

  if (negativeInventoryItems.length > 0) {
    console.log(
      `  [cancel-then-complete] BUG: ${negativeInventoryItems.length} negative bot:X:inventory entries`,
    );
    for (const entry of negativeInventoryItems.slice(0, 5)) {
      console.log(`    ${entry}`);
    }
  } else {
    console.log(`  [cancel-then-complete] bot:X:inventory has no negatives`);
  }

  if (negativeInProgressItems.length > 0) {
    console.log(
      `  [cancel-then-complete] BUG: ${negativeInProgressItems.length} negative bot:X:in_progress_app entries`,
    );
    for (const entry of negativeInProgressItems.slice(0, 5)) {
      console.log(`    ${entry}`);
    }
  } else {
    console.log(
      `  [cancel-then-complete] bot:X:in_progress_app has no negatives`,
    );
  }

  // After every trade is either cancelled or settled, no in_progress_app
  // reservations should remain. Anything > 0 is a leak.
  if (inProgressAppRemaining > 0) {
    console.log(
      `  [cancel-then-complete] LEAK: ${inProgressAppRemaining} reservations stuck in bot:X:in_progress_app after all trades resolved`,
    );
  }
  console.log("");

  return {
    name: "cancel-then-complete",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
