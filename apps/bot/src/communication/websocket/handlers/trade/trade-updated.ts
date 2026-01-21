import type { TradeUpdatedMessage } from "../../schemas/index.js";
import type { TradeState } from "../../types.js";
import { getDisplayName } from "../../utils/items.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade update events when items are added/removed
 */
export class TradeUpdatedHandler extends BaseEventHandler<TradeUpdatedMessage> {
  readonly eventName = "trade_updated";

  async handle(message: TradeUpdatedMessage): Promise<void> {
    try {
      const { botId, userItems, botItems } = message;

      this.log("info", `Trade updated`, {
        botId,
        userItemsCount: userItems?.length || 0,
        botItemsCount: botItems?.length || 0,
      });

      const botState = this.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log("info", `No active trade found for bot`, { botId });
        this.gameSessionManager.clearBotTrade(botId);
        this.gameSessionManager.declineTrade(botId);
        this.log("info", `Trade cancelled due to no active trade`, { botId });
        return;
      }

      // Update trade state with new information
      const updatedTradeState: TradeState = {
        ...botState.currentTrade,
        botItems: botItems || [],
        userItems: userItems || [],
      };

      this.gameSessionManager.setBotTrade(botId, updatedTradeState);
      this.log("info", `Trade state updated`, {
        tradeId: updatedTradeState.tradeId,
        botId,
        expectedItems: updatedTradeState.expectedItems
          .map((item) => `${getDisplayName(item.name)} (${item.name}) x ${item.quantity}`)
          .join(", "),
        userItems: updatedTradeState.userItems
          .map((item) => `${getDisplayName(item.name)} (${item.name}) x ${item.quantity}`)
          .join(", "),
      });
    } catch (error) {
      this.log("error", `Error handling trade updated event`, { error });
    }
  }

  async validate(message: TradeUpdatedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade update message");
      return false;
    }

    return true;
  }
}
