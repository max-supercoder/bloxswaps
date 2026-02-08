import { botManager } from "../../../../bot-management/core/bot.manager.js";
import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import type { TradeCompletedMessage } from "../../schemas/index.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade completion events
 * Gets emitted when a trade is completed
 */
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = "trade_completed";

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
