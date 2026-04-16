import type { GameSessionManagerService } from "../../../bot/src/modules/websocket/game-session-manager.service";
import type { BotAction } from "../../../bot/src/modules/websocket/websocket.types";

export interface BotActionCall {
  botId: string;
  action: string;
  data?: Record<string, unknown>;
  timestamp: number;
}

export type ChaosHandler = (
  botId: string,
  action: string,
  data?: Record<string, unknown>,
  timeoutMs?: number,
) => Promise<unknown>;

export interface BotActionInterceptor {
  callLog: BotActionCall[];
  chaosHandlers: Map<string, ChaosHandler>;
  setChaosHandler: (action: string, handler: ChaosHandler) => void;
  clearChaosHandlers: () => void;
  restore: () => void;
}

/**
 * Intercept GameSessionManagerService.sendBotAction to return mock responses
 * instead of sending real WebSocket messages.
 *
 * For get_inventory_quantities, it reads the current trade state from
 * GameSessionManager to compute realistic settled-trade quantities.
 */
export function installBotActionInterceptor(
  gsm: GameSessionManagerService,
): BotActionInterceptor {
  const originalSendBotAction = gsm.sendBotAction.bind(gsm);
  const interceptor: BotActionInterceptor = {
    callLog: [],
    chaosHandlers: new Map(),
    setChaosHandler(action: string, handler: ChaosHandler) {
      this.chaosHandlers.set(action, handler);
    },
    clearChaosHandlers() {
      this.chaosHandlers.clear();
    },
    restore() {
      gsm.sendBotAction = originalSendBotAction;
    },
  };

  gsm.sendBotAction = async (
    botId: string,
    action: BotAction,
    data?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<unknown> => {
    interceptor.callLog.push({
      botId,
      action,
      data,
      timestamp: Date.now(),
    });

    // Check chaos handlers first
    const chaosHandler = interceptor.chaosHandlers.get(action);
    if (chaosHandler) return chaosHandler(botId, action, data, timeoutMs);

    // Default mock responses
    return buildDefaultResponse(gsm, botId, action, data);
  };

  return interceptor;
}

function buildDefaultResponse(
  gsm: GameSessionManagerService,
  botId: string,
  action: string,
  data?: Record<string, unknown>,
): unknown {
  const base = {
    success: true,
    type: "bot_action_response",
    data: { action },
  };

  switch (action) {
    case "add_items_to_trade":
      return {
        ...base,
        data: { ...base.data, itemsAdded: 1, itemsFailed: 0, totalItems: 1 },
      };

    case "get_inventory_quantities": {
      // Build quantities from the current trade state to simulate a settled trade.
      // After completion: bot gained user items, lost bot items.
      const quantities = buildSettledQuantities(gsm, botId, data);
      return { ...base, data: { ...base.data, quantities } };
    }

    case "get_user_inventory":
      return { ...base, data: { ...base.data, items: [] } };
    case "get_all_players":
      return { ...base, data: { ...base.data, players: [] } };
    case "cancel_trade":
      return {
        ...base,
        data: { ...base.data, executionTime: 50 },
      };
    default:
      return base;
  }
}

/**
 * Build inventory quantities that reflect a settled trade.
 *
 * Reads the bot's current trade state to determine:
 * - Initial quantities from gameData.botInventory snapshot
 * - Expected gains (user items the bot should have received)
 * - Expected losses (bot items the bot should have given)
 *
 * Returns quantities as { "itemName:category": number }
 */
function buildSettledQuantities(
  gsm: GameSessionManagerService,
  botId: string,
  data?: Record<string, unknown>,
): Record<string, number> {
  const quantities: Record<string, number> = {};
  const requestedItems = (data as any)?.items as
    | Array<{ name: string; category: string }>
    | undefined;

  if (!requestedItems) return quantities;

  const tradeState = gsm.getBotState(botId)?.currentTrade;
  const botInventory = tradeState?.gameData?.botInventory;

  for (const item of requestedItems) {
    const key = `${item.name}:${item.category}`;

    // Find initial quantity from the bot inventory snapshot
    let initialQty = 0;
    if (botInventory && Array.isArray(botInventory)) {
      const found = botInventory.find(
        (inv: any) =>
          (inv.inGameName ?? inv.name) === item.name &&
          (inv.type ?? inv.category) === item.category,
      );
      initialQty = found?.quantity ?? 0;
    }

    if (!tradeState) {
      // No trade state — return initial quantities unchanged
      quantities[key] = initialQty;
      continue;
    }

    // Check if this is a user item (bot should have GAINED it after settlement)
    const userItemMatch = tradeState.expectedItems?.find(
      (ei: any) => ei.name === item.name && ei.category === item.category,
    );
    // Check if this is a bot item (bot should have LOST it after settlement)
    const botItemMatch = tradeState.expectedBotItems?.find(
      (ei: any) => ei.name === item.name && ei.category === item.category,
    );

    if (userItemMatch) {
      // Bot gained this: initial + user's quantity
      quantities[key] = initialQty + (userItemMatch.quantity ?? 0);
    } else if (botItemMatch) {
      // Bot lost this: initial - bot's quantity
      quantities[key] = Math.max(0, initialQty - (botItemMatch.quantity ?? 0));
    } else {
      quantities[key] = initialQty;
    }
  }

  return quantities;
}
