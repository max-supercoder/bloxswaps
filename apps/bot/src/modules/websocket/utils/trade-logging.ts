import type { TradeItem, WebSocketMessage } from "../schemas";
import type { TradeState } from "../websocket.types";

type LogContext = Record<string, unknown>;

function countItems(items?: TradeItem[] | null): number {
  return items?.reduce((total, item) => total + item.quantity, 0) ?? 0;
}

export function formatTradeItems(
  items?: TradeItem[] | null,
  limit = 6,
): string {
  if (!items || items.length === 0) return "none";

  const formatted = items.slice(0, limit).map((item) => {
    const category = item.category ? ` [${item.category}]` : "";
    return `${item.name} x ${item.quantity}${category}`;
  });

  const hiddenCount = items.length - formatted.length;
  if (hiddenCount > 0) formatted.push(`+${hiddenCount} more`);

  return formatted.join(", ");
}

export function mergeLogContext(
  ...contexts: Array<LogContext | null | undefined>
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};

  for (const context of contexts) {
    if (!context) continue;

    for (const [key, value] of Object.entries(context)) {
      if (value !== undefined) merged[key] = value;
    }
  }

  return merged;
}

export function buildTradeStateLogContext(
  tradeState?: TradeState | null,
): Record<string, unknown> {
  if (!tradeState) return {};

  return {
    currentBotTradeId: tradeState.tradeId,
    tradeUserId: tradeState.userId,
    tradeRobloxUserId: tradeState.robloxUserId,
    tradeUsername: tradeState.robloxUsername,
    tradeCancellationReason: tradeState.cancellationReason,
    botItemsAdded: tradeState.botItemsAdded,
    expectedUserItemsCount: countItems(tradeState.expectedItems),
    expectedUserItems: formatTradeItems(tradeState.expectedItems),
    expectedBotItemsCount: countItems(tradeState.expectedBotItems),
    expectedBotItems: formatTradeItems(tradeState.expectedBotItems),
    observedUserItemsCount: countItems(tradeState.userItems),
    observedUserItems: formatTradeItems(tradeState.userItems),
    observedBotItemsCount: countItems(tradeState.botItems),
    observedBotItems: formatTradeItems(tradeState.botItems),
  };
}

export function buildMessageLogContext(
  message: WebSocketMessage,
): Record<string, unknown> {
  const baseContext: Record<string, unknown> = {
    eventType: message.type,
    botId: message.botId,
  };

  if (message.messageId) baseContext.messageId = message.messageId;
  if (message.timestamp !== undefined)
    baseContext.messageTimestamp = message.timestamp;

  switch (message.type) {
    case "trade_started":
      return mergeLogContext(baseContext, {
        eventRobloxUserId: message.userId,
        eventUsername: message.username,
      });
    case "trade_updated":
      return mergeLogContext(baseContext, {
        eventRobloxUserId: message.userId,
        messageUserItemsCount: countItems(message.userItems),
        messageUserItems: formatTradeItems(message.userItems),
        messageBotItemsCount: countItems(message.botItems),
        messageBotItems: formatTradeItems(message.botItems),
      });
    case "trade_accept_requested":
      return mergeLogContext(baseContext, {
        messageBotTradeId: message.botTradeId,
        eventRobloxUserId: message.userId,
        messageUserItemsCount: countItems(message.tradeItems.userItems),
        messageUserItems: formatTradeItems(message.tradeItems.userItems),
        messageBotItemsCount: countItems(message.tradeItems.botItems),
        messageBotItems: formatTradeItems(message.tradeItems.botItems),
      });
    case "trade_completed":
      return mergeLogContext(baseContext, {
        messageBotTradeId: message.botTradeId,
        eventRobloxUserId: message.userId,
        receivedItemsCount: countItems(message.receivedItems),
        receivedItems: formatTradeItems(message.receivedItems),
        messageUserItemsCount: countItems(message.tradeItems?.userItems),
        messageUserItems: formatTradeItems(message.tradeItems?.userItems),
        messageBotItemsCount: countItems(message.tradeItems?.botItems),
        messageBotItems: formatTradeItems(message.tradeItems?.botItems),
      });
    case "trade_cancelled":
      return mergeLogContext(baseContext, {
        messageBotTradeId: message.botTradeId,
      });
    case "trade_id_timeout":
      return mergeLogContext(baseContext, {
        eventRobloxUserId: message.userId,
      });
    case "player_joined":
      return mergeLogContext(baseContext, {
        eventUsername: message.username,
        eventDisplayName: message.displayName,
        eventRobloxUserId: message.playerId,
      });
    case "player_left":
      return mergeLogContext(baseContext, {
        eventRobloxUserId: message.playerId,
      });
    default:
      return baseContext;
  }
}

export function buildTradeHistoryMeta(
  message: WebSocketMessage,
): Record<string, unknown> {
  const context = buildMessageLogContext(message);
  const entries = Object.entries(context).filter(
    ([key]) =>
      key !== "eventType" &&
      key !== "botId" &&
      key !== "messageId" &&
      key !== "messageTimestamp",
  );

  return Object.fromEntries(entries);
}
