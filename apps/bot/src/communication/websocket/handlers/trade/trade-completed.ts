import { type Bot, BotTradeStatus } from "@bloxswaps/database";
import { botManager } from "../../../../bot-management/core/bot.manager.js";
import { sendFriendRequest } from "../../../../bot-management/index.js";
import { BLOCK_WARN_MESSAGE } from "../../../../constants/bot.constants.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import type { TradeCompletedMessage } from "../../schemas/index.js";
import type { TradeState } from "../../types.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade completion events
 * Gets emitted when a trade is completed
 */
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = "trade_completed";

  private informIfMoreTrades = async (tradeState: TradeState, botId: Bot["id"]) => {
    // Notify user which bot is next after completion
    const updatedTrade = await this.tradeService.getBotTradeById(tradeState.tradeId, true);
    if (!updatedTrade) {
      this.log("error", `Missing updated trade`, { botId, tradeId: tradeState.tradeId });
      return;
    }
    const parentTrade = await this.tradeService.getTradeById(updatedTrade?.tradeId, true);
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

    const username = parentTrade.user.robloxUsername ?? parentTrade.user.robloxDisplayName;

    if (nextPending) {
      const nextBot = await botManager.db.getBotById(nextPending.botId);
      this.log("info", `Next bot`, { nextBot });
      const nextBotName = nextBot?.name || "the next bot";
      this.log("info", `Next bot name`, { nextBotName });
      await this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `The next trade is with ${nextBotName}. Please join that bot next. `,
      );
      sendFriendRequest(nextPending.botId, parentTrade.user.robloxUserId).then(() =>
        this.gameSessionManager
          .sendUserMessage(
            botId,
            MESSAGE_TYPES.CHAT_MESSAGE,
            username,
            `${nextBotName} tried sending you a connection request`,
          )
          .catch((e) => console.error(e)),
      );
    } else {
      await this.gameSessionManager.sendUserMessage(
        botId,
        MESSAGE_TYPES.CHAT_MESSAGE,
        username,
        `The trade sequence is complete. Thank you for using BloxSwaps!`,
      );
    }
    await this.gameSessionManager.sendUserMessage(
      botId,
      MESSAGE_TYPES.CHAT_MESSAGE,
      username,
      BLOCK_WARN_MESSAGE,
    );
  };

  async handle(message: TradeCompletedMessage): Promise<void> {
    try {
      const { botId } = message;

      this.log("info", `Trade completed`, { botId });

      const [botState, bot] = await Promise.all([
        this.gameSessionManager.getBotState(botId),
        botManager.db.getBotById(botId),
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
      tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

      /**
       * Inform user if there are more trades in the sequence
       */

      await Promise.all([
        this.tradeService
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
        this.fetchAndUpdateUserInventory(botId, tradeState.robloxUsername),
        this.informIfMoreTrades(tradeState, botId),
      ]);

      robloxBlockQueueService.addDelayedBlock(Number(tradeState.robloxUserId), botId);

      this.gameSessionManager.clearBotTrade(botId);
    } catch (error) {
      this.log("error", `Error handling trade completed event`, { error });
    }
  }

  async validate(message: TradeCompletedMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("info", "Missing botId in trade completed message");
      return false;
    }

    return true;
  }
}
