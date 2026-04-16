import type { SimulatedBotTrade, SimulatedTrade } from "./create-trade";

export interface EventStep {
  eventType: string;
  botId: string;
  message: Record<string, unknown>;
  delayMs: number;
}

/**
 * Build a happy-path event sequence for a trade.
 * For multi-bot trades, generates sequential sequences per bot in execution order.
 */
export function buildHappyPathSequence(
  trade: SimulatedTrade,
  stepDelay = 50,
): EventStep[] {
  const steps: EventStep[] = [];

  for (const bt of trade.botTrades) {
    steps.push(...buildBotTradeSequence(trade, bt, stepDelay));
  }

  return steps;
}

/**
 * Build event sequence for a single bot trade leg.
 */
function buildBotTradeSequence(
  trade: SimulatedTrade,
  bt: SimulatedBotTrade,
  stepDelay: number,
): EventStep[] {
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

  // Build inventory snapshots for gameData
  // Bot has at least these items plus some extras
  const botInventory = bt.appItems.map((i) => ({
    inGameName: i.inGameName,
    quantity: i.quantity + 2, // Bot has more than needed
    type: i.type,
  }));
  const userInventory = bt.userItems.map((i) => ({
    inGameName: i.inGameName,
    quantity: i.quantity,
    type: i.type,
  }));

  return [
    // 1. trade_started
    {
      eventType: "trade_started",
      botId: bt.botId,
      message: {
        type: "trade_started",
        botId: bt.botId,
        userId: trade.user.robloxUserId,
        username: trade.user.robloxUsername,
        gameData: {
          userInventory,
          botInventory,
        },
      },
      delayMs: stepDelay,
    },
    // 2. trade_updated (user adds items)
    {
      eventType: "trade_updated",
      botId: bt.botId,
      message: {
        type: "trade_updated",
        botId: bt.botId,
        botTradeId: bt.id,
        userId: trade.user.robloxUserId,
        userItems,
        botItems,
      },
      delayMs: stepDelay,
    },
    // 3. trade_accept_requested (user clicks accept)
    {
      eventType: "trade_accept_requested",
      botId: bt.botId,
      message: {
        type: "trade_accept_requested",
        botId: bt.botId,
        botTradeId: bt.id,
        tradeItems: { userItems, botItems },
      },
      delayMs: stepDelay,
    },
    // 4. trade_completed
    {
      eventType: "trade_completed",
      botId: bt.botId,
      message: {
        type: "trade_completed",
        botId: bt.botId,
        botTradeId: bt.id,
        userId: trade.user.robloxUserId,
        receivedItems: userItems,
        tradeItems: { userItems, botItems },
      },
      delayMs: stepDelay,
    },
  ];
}

/**
 * Build a sequence that stops before completion (for chaos scenarios).
 */
export function buildPartialSequence(
  trade: SimulatedTrade,
  stopBefore:
    | "trade_updated"
    | "trade_accept_requested"
    | "trade_completed"
    | "trade_cancelled",
  stepDelay = 50,
): EventStep[] {
  const fullSequence = buildHappyPathSequence(trade, stepDelay);
  const stopIndex = fullSequence.findIndex((s) => s.eventType === stopBefore);
  if (stopIndex === -1) return fullSequence;
  return fullSequence.slice(0, stopIndex);
}

/**
 * Build a cancellation sequence (trade_started → trade_cancelled).
 */
export function buildCancellationSequence(
  trade: SimulatedTrade,
  stepDelay = 50,
): EventStep[] {
  const bt = trade.botTrades[0];
  const partial = buildPartialSequence(trade, "trade_updated", stepDelay);

  partial.push({
    eventType: "trade_cancelled",
    botId: bt.botId,
    message: {
      type: "trade_cancelled",
      botId: bt.botId,
      botTradeId: bt.id,
    },
    delayMs: stepDelay,
  });

  return partial;
}
