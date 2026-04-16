import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * HYPOTHESIS: Trade is cancelled, then a late trade_completed arrives
 * and transitions the CANCELLED BotTrade to COMPLETED.
 *
 * The bug: `completeBotTrade` uses `WHERE status != COMPLETED` which matches
 * CANCELLED. So the flip happens, settlement runs, and `totalQuantity` gets
 * decremented — but `availableQuantity` was already restored by the prior
 * `releaseReservedItems` call. Result: `available > total` invariant broken.
 *
 * Production trigger: Any path where cancellation and completion events race
 * or arrive out of order. Examples:
 * - player_left fires, trade_cancelled handler runs cancelEntireTrade, then
 *   a late trade_completed arrives from network buffering
 * - Timeout task cancels the trade, but the user actually completed it in-game
 *   and the completion event arrives after the timeout
 *
 * This scenario simulates that by:
 * 1. Creating a trade (availableQuantity decremented)
 * 2. Running trade_started + trade_updated (sets up state)
 * 3. Directly calling cancelEntireTrade (simulates player_left/timeout cancel)
 * 4. Firing trade_completed event (late arrival)
 * 5. Checking if the inventory invariant was broken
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

  // Snapshot initial item state for comparison
  const initialItems = await (sim.prisma as any).itemDetails.findMany({
    select: {
      id: true,
      inGameName: true,
      totalQuantity: true,
      availableQuantity: true,
    },
  });
  const initialMap = new Map(initialItems.map((i: any) => [i.id, i]));

  for (let i = 0; i < tradeCount; i++) {
    try {
      const trade = await createSimulatedTrade(sim.prisma as any, seeded);
      created++;
      const bt = trade.botTrades[0];

      // Phase 1: Run through trade_started + trade_updated
      // (Reserves state in memory, but also allows events to run)
      const partial = buildPartialSequence(trade, "trade_accept_requested");
      await replaySequence(sim, partial);

      // Phase 2: Cancel the trade (simulates player_left or timeout)
      await sim.tradeService.cancelEntireTrade(trade.id, "PLAYER_LEFT" as any);

      // Verify the cancel: availableQuantity should have been restored
      const afterCancel = await (sim.prisma as any).itemDetails.findMany({
        where: {
          id: { in: bt.appItems.map((ai) => ai.itemDetailsId) },
        },
      });
      for (const item of afterCancel) {
        if (item.availableQuantity > item.totalQuantity) {
          console.log(
            `  [cancel-then-complete] WEIRD: After cancel, ${item.inGameName} already has available>${item.totalQuantity}`,
          );
        }
      }

      // Phase 3: Fire a LATE trade_completed event
      // This simulates network delay or settlement detection after cancel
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
        // May throw
      }
    } catch (err) {
      if (config.verbose) {
        console.log(`  [cancel-then-complete] Trade ${i} failed: ${err}`);
      }
    }
  }

  // Wait for async settleTradeItemQuantitiesOnComplete tasks
  await sleep(1000);

  // Compare final state to initial
  const finalItems = await (sim.prisma as any).itemDetails.findMany({
    select: {
      id: true,
      inGameName: true,
      totalQuantity: true,
      availableQuantity: true,
    },
  });

  let brokenCount = 0;
  let totalDeltaAvailExceedsTotal = 0;
  for (const item of finalItems) {
    if (item.availableQuantity > item.totalQuantity) {
      brokenCount++;
      totalDeltaAvailExceedsTotal +=
        item.availableQuantity - item.totalQuantity;
      if (brokenCount <= 5) {
        const initial: any = initialMap.get(item.id);
        console.log(
          `  [cancel-then-complete] BUG: ${item.inGameName}: ` +
            `total ${initial?.totalQuantity ?? "?"}→${item.totalQuantity}, ` +
            `available ${initial?.availableQuantity ?? "?"}→${item.availableQuantity} ` +
            `(available > total by ${item.availableQuantity - item.totalQuantity})`,
        );
      }
    }
  }

  if (brokenCount > 0) {
    console.log(
      `  [cancel-then-complete] ItemDetails INVARIANT VIOLATED on ${brokenCount} items, total excess = ${totalDeltaAvailExceedsTotal}`,
    );
  } else {
    console.log(
      `  [cancel-then-complete] No ItemDetails invariant violations detected`,
    );
  }

  // Also verify bot inventory state — does sum(BotInventory) match totalQuantity?
  const botInventoryCheck = (await (sim.prisma as any).$queryRawUnsafe(`
    SELECT id.id, id.in_game_name, id.total_quantity as stored_total,
      COALESCE(SUM(bi.quantity), 0) as actual_sum
    FROM item_details id
    LEFT JOIN bot_inventory bi ON bi.item_details_id = id.id
    GROUP BY id.id, id.in_game_name, id.total_quantity
    HAVING id.total_quantity <> COALESCE(SUM(bi.quantity), 0)
  `)) as Array<{
    id: string;
    in_game_name: string;
    stored_total: number;
    actual_sum: bigint;
  }>;

  if (botInventoryCheck.length > 0) {
    console.log(
      `  [cancel-then-complete] BotInventory ALSO out of sync on ${botInventoryCheck.length} items:`,
    );
    for (const row of botInventoryCheck.slice(0, 5)) {
      console.log(
        `    ${row.in_game_name}: ItemDetails.total=${row.stored_total}, sum(BotInventory)=${row.actual_sum}`,
      );
    }
  } else {
    console.log(
      `  [cancel-then-complete] BotInventory sums match ItemDetails.totalQuantity (only availableQuantity is corrupt)`,
    );
  }

  // Aggregate: how bad is this per % of trades run?
  const pctBroken =
    created > 0 ? ((brokenCount / created) * 100).toFixed(0) : "0";
  console.log(
    `  [cancel-then-complete] ${brokenCount}/${created} trades caused invariant breaks (${pctBroken}%)`,
  );
  console.log("");

  return {
    name: "cancel-then-complete",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
