import { TradeRole } from "@bloxswaps/database";
import { botManager } from "../../../../bot-management/index.js";
import { sendDiscordNotification } from "../../../../bot-management/utils/notify.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { FRAUD_ALERTS_WEBHOOK } from "../../../../constants/webhook.constants.js";
import type { TradeAcceptRequestedMessage } from "../../schemas/index.js";
import { performFraudCheck } from "../../utils/fraud-detection.js";
import { getDisplayName } from "../../utils/items.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade accept requests from users
 * This happens when a user accepts a trade request
 */
export class TradeAcceptRequestedHandler extends BaseEventHandler<TradeAcceptRequestedMessage> {
  readonly eventName = "trade_accept_requested";

  async handle(message: TradeAcceptRequestedMessage): Promise<void> {
    try {
      const { botId, tradeItems } = message;

      this.log("info", `Trade accept requested`, { botId });

      const botState = this.gameSessionManager.getBotState(botId);
      const bot = await botManager.db.getBotById(botId);
      if (!botState?.currentTrade || !bot) {
        this.log("error", `No active trade found for bot`, { botId });
        await Promise.all([
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
        ]);
        return;
      }

      const tradeState = botState.currentTrade;

      // First, check if the trade is still active in the database
      const botTrade = await this.tradeService.getBotTradeById(tradeState.tradeId, true);
      if (!botTrade) {
        this.log("info", `Trade no longer active in database`, {
          botId,
          tradeId: tradeState.tradeId,
        });

        // Trade was cancelled/completed, decline it in game session
        await this.gameSessionManager.declineTrade(botId);
        await this.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_CANCELLED,
          tradeState.robloxUsername,
        );
        this.gameSessionManager.clearBotTrade(botId);
        return;
      }

      // Secondly, we check if the parent trade is still active
      const parentTrade = await this.tradeService.getTradeById(botTrade.trade.id, true);
      if (!parentTrade) {
        this.log("info", `Parent trade no longer active in database`, {
          botId,
          tradeId: botTrade.trade.id,
        });
        await Promise.all([
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
          this.tradeService.cancelEntireTrade(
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
        this.log("info", `Certain items are needed to complete the trade`, {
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

        await this.gameSessionManager.sendUserMessage(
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
        await this.gameSessionManager.sendUserMessage(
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
        this.log("info", `Fraud detected`, { botId, reason, newBalance });
        void sendDiscordNotification(
          `**Fraud Detected (Accept Requested)**\n` +
            `botId: ${botId}\n` +
            `botName: ${bot.name}\n` +
            `tradeId: ${botTrade.trade.id}\n` +
            `botTradeId: ${botTrade.id}\n` +
            `username: ${tradeState.robloxUsername}\n` +
            `reason: ${reason}`,
          FRAUD_ALERTS_WEBHOOK,
        );
        await Promise.all([
          this.gameSessionManager.declineTrade(botId),
          this.gameSessionManager.clearBotTrade(botId),
          this.tradeService.cancelEntireTrade(botTrade.trade.id, reason ?? "Fraud detected"),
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
        this.log("info", `Bot items mismatched`, {
          botId,
          tradeId: tradeState.tradeId,
          botItems,
          expectedBotItems: expectedBotItems.map((item) => ({
            name: item.itemDetails.inGameName,
            quantity: item.quantity,
            category: item.itemDetails.type,
          })),
        });
        await this.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_CANCELLED,
          tradeState.robloxUsername,
          "Bot items mismatched",
        );
        await this.gameSessionManager.declineTrade(botId);
        this.gameSessionManager.clearBotTrade(botId);
        await this.tradeService.cancelEntireTrade(botTrade.trade.id, "Bot items mismatched");
        return;
      }

      // Accept the trade
      await this.gameSessionManager.acceptTrade(botId);
    } catch (error) {
      this.log("error", `Error handling trade accept requested event`, { error });
    }
  }

  async validate(message: TradeAcceptRequestedMessage): Promise<boolean> {
    if (!message.botId || !message.tradeItems) {
      this.log("info", "Missing required fields in trade accept request", {
        hasBotId: !!message.botId,
        hasTradeItems: !!message.tradeItems,
      });
      return false;
    }

    return true;
  }
}
