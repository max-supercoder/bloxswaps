import { TradeRole } from "@bloxswaps/database";
import { botManager } from "../../../../bot-management/index.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { TradeAcceptRequestedMessage } from "../../schemas/index.js";
import { performFraudCheck } from "../../utils/fraud-detection.js";
import { getDisplayName } from "../../utils/items.js";
import { BaseEventHandler, EventContext } from "../base-handler.js";

/**
 * Handles trade accept requests from users
 * This happens when a user accepts a trade request
 */
export class TradeAcceptRequestedHandler extends BaseEventHandler<TradeAcceptRequestedMessage> {
  readonly eventName = "trade_accept_requested";

  async handle(message: TradeAcceptRequestedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, tradeItems } = message;

      this.log("info", `Trade accept requested`, { botId });

      const botState = context.gameSessionManager.getBotState(botId);
      const bot = await botManager.db.getBotById(botId);
      if (!botState?.currentTrade || !bot) {
        this.log("error", `No active trade found for bot`, { botId });
        await Promise.all([
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      const tradeState = botState.currentTrade;

      // First, check if the trade is still active in the database
      const botTrade = await context.tradeService.getBotTradeById(tradeState.tradeId, true);
      if (!botTrade) {
        this.log("warn", `Trade no longer active in database`, {
          botId,
          tradeId: tradeState.tradeId,
        });

        // Trade was cancelled/completed, decline it in game session
        await context.gameSessionManager.declineTrade(botId);
        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_CANCELLED,
          tradeState.robloxUsername,
        );
        context.gameSessionManager.clearBotTrade(botId);
        return;
      }

      // Secondly, we check if the parent trade is still active
      const parentTrade = await context.tradeService.getTradeById(botTrade.trade.id, true);
      if (!parentTrade) {
        this.log("warn", `Parent trade no longer active in database`, {
          botId,
          tradeId: botTrade.trade.id,
        });
        await Promise.all([
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
          context.tradeService.cancelEntireTrade(
            botTrade.trade.id,
            "Parent trade no longer active in database",
          ),
        ]);
        return;
      }

      // Validate that user has added the correct items
      const expectedItems = botTrade.items.filter((item) => item.tradeRole === TradeRole.USER);
      const expectedBotItems = botTrade.items.filter((item) => item.tradeRole === TradeRole.APP);

      const userItems = tradeItems.userItems || [];

      const hasAllItems = expectedItems.every((expectedItem) => {
        const userItem = userItems.find(
          (item) =>
            item.name === expectedItem.itemDetails.inGameName &&
            item.quantity >= expectedItem.quantity,
        );
        return userItem && userItem.quantity >= expectedItem.quantity;
      });

      if (!hasAllItems) {
        this.log("warn", `Certain items are needed to complete the trade`, {
          botId,
          tradeId: tradeState.tradeId,
          expectedItems: expectedItems.length,
          userItems: userItems.length,
        });

        const neededItems = expectedItems
          .map((item) => {
            const userItem = userItems.find((i) => i.name === item.itemDetails.inGameName);
            if (userItem && userItem.quantity >= item.quantity) {
              return null;
            }
            return {
              name: item.itemDetails.inGameName,
              quantity: item.quantity - (userItem?.quantity || 0),
            };
          })
          .filter((item) => item !== null);

        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.ITEMS_NEEDED,
          tradeState.robloxUsername,
          neededItems.map((item) => `${item.quantity}x${getDisplayName(item.name)}`).join(", "),
        );
        return;
      }

      // if the user is giving extra items, send a message to the user
      const extraItems = userItems
        .filter(
          (item) =>
            !expectedItems.some(
              (expectedItem) =>
                expectedItem.itemDetails.inGameName === item.name &&
                expectedItem.quantity === item.quantity,
            ),
        )
        .map((item) => {
          const extraItemQuantity = expectedItems.find(
            (expectedItem) =>
              expectedItem.itemDetails.inGameName === item.name &&
              expectedItem.quantity < item.quantity,
          )?.quantity;
          return {
            name: item.name,
            quantity: extraItemQuantity ? item.quantity - extraItemQuantity : item.quantity,
          };
        });

      if (extraItems.length > 0) {
        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.EXTRA_ITEMS,
          tradeState.robloxUsername,
          extraItems.map((item) => `${item.quantity}x${getDisplayName(item.name)}`).join(", "),
        );
        return;
      }

      const { isFraud, reason, newBalance } = await performFraudCheck(
        botTrade.items,
        botTrade.trade.user.siteBalance,
      );
      if (isFraud) {
        this.log("warn", `Fraud detected`, { botId, reason, newBalance });
        await Promise.all([
          context.gameSessionManager.declineTrade(botId),
          context.gameSessionManager.clearBotTrade(botId),
          context.tradeService.cancelEntireTrade(botTrade.trade.id, reason ?? "Fraud detected"),
        ]);
        return;
      }

      // check if the bot is missing or offering extra items
      const botItems = tradeItems.botItems || [];
      const botItemsMismatched =
        botItems.length !== expectedBotItems.length ||
        botItems.some(
          (item) =>
            !expectedBotItems.some(
              (expectedItem) =>
                expectedItem.itemDetails.inGameName === item.name &&
                expectedItem.quantity === item.quantity,
            ),
        );

      if (botItemsMismatched) {
        this.log("warn", `Bot items mismatched`, {
          botId,
          tradeId: tradeState.tradeId,
          botItems,
          expectedBotItems: expectedBotItems.map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
        });
        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_CANCELLED,
          tradeState.robloxUsername,
          "Bot items mismatched",
        );
        await context.gameSessionManager.declineTrade(botId);
        context.gameSessionManager.clearBotTrade(botId);
        await context.tradeService.cancelEntireTrade(botTrade.trade.id, "Bot items mismatched");
        return;
      }

      // Accept the trade
      await context.gameSessionManager.acceptTrade(botId);
    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeAcceptRequestedMessage, context: EventContext): Promise<boolean> {
    if (!message.botId || !message.tradeItems) {
      this.log("warn", "Missing required fields in trade accept request", {
        hasBotId: !!message.botId,
        hasTradeItems: !!message.tradeItems,
      });
      return false;
    }

    return true;
  }
}
