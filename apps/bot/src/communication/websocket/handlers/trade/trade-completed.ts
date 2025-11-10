import { BotTradeStatus } from "@bloxswaps/database";
import { BotManager } from "../../../../bot-management/core/bot.manager.js";
import { ServiceFactory } from "../../../../bot-management/socials/utils/service.factory.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { RobloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { TradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import { TradeCompletedMessage } from "../../schemas/index.js";
import { BaseEventHandler, EventContext } from "../base-handler.js";

/**
 * Handles trade completion events
 * Gets emitted when a trade is completed
 */
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = "trade_completed";

  async handle(message: TradeCompletedMessage, context: EventContext): Promise<void> {
    try {
      const { botId } = message;

      this.log("info", `Trade completed`, { botId });

      const [botState, bot, cookie] = await Promise.all([
        context.gameSessionManager.getBotState(botId),
        BotManager.getInstance().db.getBotById(botId),
        ServiceFactory.getInstance().getService("cookieManager").getValidCookie(botId),
      ]);

      if (!botState?.currentTrade || !bot) {
        this.log("error", `Missing bot state or bot data`, {
          botId,
          hasState: !!botState?.currentTrade,
          hasBot: !!bot,
        });
        return;
      }

      const tradeState = botState.currentTrade;

      // Cancel trade timeout - trade completed successfully
      TradeTimeoutService.getInstance().cancelTradeTimeout(tradeState.tradeId);

      if (cookie) {
        console.log("blocking user", tradeState.robloxUserId);
        try {
          const wasBlocked = await RobloxBlockQueueService.getInstance().blockUser(
            Number(tradeState.robloxUserId),
            cookie.cookie,
            botId,
            { robloxUsername: tradeState.robloxUsername },
          );

          if (wasBlocked) {
            this.log("info", `Successfully queued block for user after trade completion`, {
              robloxUsername: tradeState.robloxUsername,
              userId: tradeState.userId,
            });
          } else {
            this.log("info", `Skipped blocking admin user after trade completion`, {
              robloxUsername: tradeState.robloxUsername,
              userId: tradeState.userId,
            });
          }
        } catch (error) {
          this.log("error", `Failed to add user to block queue`, { botId, error });
        }
      }

      Promise.all([
        context.tradeService
          .completeBotTrade(tradeState.tradeId, botId)
          .then(() => {
            this.log("info", `Bot trade completed`, {
              botId,
              tradeId: tradeState.tradeId,
              userId: tradeState.userId,
            });
          })
          .catch((error) => {
            this.log("error", `Failed to complete bot trade`, {
              botId,
              tradeId: tradeState.tradeId,
              userId: tradeState.userId,
              error,
            });
          }),
        context.gameSessionManager
          .getUserInventory(botId, tradeState.robloxUsername)
          .then((inventoryResponse) => {
            if (inventoryResponse.success && inventoryResponse.data?.inventory) {
              context.inventoryService.updateUserInventory(
                tradeState.robloxUserId,
                inventoryResponse.data.inventory,
              );
            }
          })
          .catch((error) => {
            this.log("error", `Failed to update user inventory after trade`, { botId, error });
          }),
        context.gameSessionManager
          .getUserInventory(botId, bot.name)
          .then((inventoryResponse) => {
            if (inventoryResponse.success && inventoryResponse.data?.inventory) {
              context.inventoryService.syncBotInventory({
                id: botId,
                name: bot.name,
                inventory: inventoryResponse.data.inventory,
                game: "MM2",
              });
            }
          })
          .catch((error) => {
            this.log("error", `Failed to update bot inventory after trade`, { botId, error });
          }),
        (async () => {
          // Notify user which bot is next after completion
          const updatedTrade = await context.tradeService.getBotTradeById(tradeState.tradeId, true);
          if (!updatedTrade) {
            this.log("error", `Missing updated trade`, { botId, tradeId: tradeState.tradeId });
            return;
          }
          const parentTrade = await context.tradeService.getTradeById(updatedTrade?.tradeId, true);
          if (!parentTrade) {
            this.log("error", `Missing parent trade`, { botId, tradeId: updatedTrade?.tradeId });
            return;
          }
          const nextPending = parentTrade.botTrades.find(
            (bt) =>
              bt.executionOrder === updatedTrade.executionOrder + 1 &&
              bt.status === BotTradeStatus.IN_PROGRESS,
          );

          this.log("info", `Next pending bot`, { nextPending });

          if (nextPending) {
            const nextBot = await BotManager.getInstance().db.getBotById(nextPending.botId);
            this.log("info", `Next bot`, { nextBot });
            const nextBotName = nextBot?.name || "the next bot";
            this.log("info", `Next bot name`, { nextBotName });
            await context.gameSessionManager.sendUserMessage(
              botId,
              MESSAGE_TYPES.CHAT_MESSAGE,
              parentTrade.user.robloxUsername,
              `The next trade is with ${nextBotName}. Please join that bot next.`,
            );
          } else {
            await context.gameSessionManager.sendUserMessage(
              botId,
              MESSAGE_TYPES.CHAT_MESSAGE,
              parentTrade.user.robloxUsername,
              "The trade sequence is complete. Thank you for using BloxSwaps!",
            );
          }
        })(),
      ]);

      context.gameSessionManager.clearBotTrade(botId);
    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeCompletedMessage, _context: EventContext): Promise<boolean> {
    if (!message.botId) {
      this.log("warn", "Missing botId in trade completed message");
      return false;
    }

    return true;
  }
}
