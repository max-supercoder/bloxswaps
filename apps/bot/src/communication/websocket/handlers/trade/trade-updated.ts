import { TradeUpdatedMessage } from "../../schemas/index.js";
import { TradeState } from "../../types.js";
import { getDisplayName } from "../../utils/items.js";
import { BaseEventHandler, EventContext } from "../base-handler.js";

/**
 * Handles trade update events when items are added/removed
 */
export class TradeUpdatedHandler extends BaseEventHandler<TradeUpdatedMessage> {
  readonly eventName = "trade_updated";

  async handle(message: TradeUpdatedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, userItems, botItems } = message;

      this.log("info", `Trade updated`, {
        botId,
        userItemsCount: userItems?.length || 0,
        botItemsCount: botItems?.length || 0,
      });

      const botState = context.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log("warn", `No active trade found for bot`, { botId });
        context.gameSessionManager.clearBotTrade(botId);
        context.gameSessionManager.declineTrade(botId);
        this.log("info", `Trade cancelled due to no active trade`, { botId });
        return;
      }

      // Update trade state with new information
      const updatedTradeState: TradeState = {
        ...botState.currentTrade,
        botItems: botItems || [],
        userItems: userItems || [],
      };

      context.gameSessionManager.setBotTrade(botId, updatedTradeState);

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
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeUpdatedMessage, context: EventContext): Promise<boolean> {
    if (!message.botId) {
      this.log("warn", "Missing botId in trade update message");
      return false;
    }

    return true;
  }
}
