import { createMockWs } from "../mocks/ws-factory";
import type { ScenarioContext, ScenarioResult } from "../runner";
import { replaySequence, sleep } from "../runner";
import { createSimulatedTrade } from "../trade/create-trade";
import { buildPartialSequence } from "../trade/event-sequence";

/**
 * Scenario: player_left races with trade_accept_requested.
 *
 * Both events are serialized per-bot (queued), so one runs first.
 * player_left sets cancellationReason on the trade state and fires cancel_trade.
 * trade_accept_requested should see the cancelled state and not accept.
 * Then trade_cancelled should clean up.
 */
export async function runPlayerLeftRace(
  ctx: ScenarioContext,
): Promise<ScenarioResult> {
  const { sim, seeded } = ctx;
  const tradeCount = 10;
  let created = 0;

  console.log(
    `  [player-left-race] Testing ${tradeCount} trades with player_left racing accept`,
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

      // Run through trade_started + trade_updated (state is set)
      const partial = buildPartialSequence(trade, "trade_accept_requested");
      await replaySequence(sim, partial);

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

      // Fire player_left and trade_accept_requested "simultaneously"
      // (both enqueue on the same bot's queue — player_left runs first)
      const ws = createMockWs(bt.botId);

      const playerLeftPromise = sim.eventManager
        .handleEvent(
          "player_left" as any,
          {
            type: "player_left",
            botId: bt.botId,
            displayName: trade.user.robloxUsername,
            username: trade.user.robloxUsername,
            playerId: Number(trade.user.robloxUserId),
          } as any,
          ws,
        )
        .catch(() => {});

      const acceptPromise = sim.eventManager
        .handleEvent(
          "trade_accept_requested" as any,
          {
            type: "trade_accept_requested",
            botId: bt.botId,
            botTradeId: bt.id,
            tradeItems: { userItems, botItems },
          } as any,
          ws,
        )
        .catch(() => {});

      await Promise.all([playerLeftPromise, acceptPromise]);

      // Fire trade_cancelled (triggered by player_left's cancel_trade action)
      try {
        await sim.eventManager.handleEvent(
          "trade_cancelled" as any,
          {
            type: "trade_cancelled",
            botId: bt.botId,
            botTradeId: bt.id,
          } as any,
          ws,
        );
      } catch {
        // Expected
      }
    } catch (err) {
      if (ctx.config.verbose) {
        console.log(`  [player-left-race] Trade ${i} failed: ${err}`);
      }
    }
  }

  await sleep(500);

  return {
    name: "player-left-race",
    tradesCreated: created,
    tradesCompleted: 0,
    tradesCancelled: 0,
  };
}
