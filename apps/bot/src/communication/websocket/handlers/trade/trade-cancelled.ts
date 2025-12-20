import { SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED } from "../../../../constants/bot.constants.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { tradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import { TradeCancelledMessage } from "../../schemas/index.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 */
export class TradeCancelledHandler extends BaseEventHandler<TradeCancelledMessage> {
  readonly eventName = "trade_cancelled";

  async handle(message: TradeCancelledMessage): Promise<void> {
    try {
      const { botId } = message;

      this.log("info", `Trade cancelled`, { botId });

      const botState = this.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log("warn", `No active trade found for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Cancel trade timeout - trade was cancelled/declined
      tradeTimeoutService.cancelTradeTimeout(tradeState.tradeId);

      // Update trade status in database and trigger centralized recalculation
      if (tradeState.tradeId) {
        // tradeState.tradeId is a botTrade id; fetch to get the parent trade id
        const botTrade = await this.tradeService.getBotTradeById(tradeState.tradeId);
        if (!botTrade) {
          this.log("error", `No bot trade found for trade`, { tradeId: tradeState.tradeId });
          this.gameSessionManager.clearBotTrade(botId);
          return;
        }

        await Promise.all([
          this.tradeService.cancelEntireTrade(botTrade.trade.id, "Trade cancelled/declined"),
          this.gameSessionManager.sendUserMessage(
            botId,
            MESSAGE_TYPES.TRADE_CANCELLED,
            tradeState.robloxUsername,
          ),
        ]);

        this.log("info", `Trade declined and cancelled`, {
          tradeId: botTrade.trade.id,
          botId,
          userId: tradeState.userId,
        });
      }

      setTimeout(() => {
        robloxBlockQueueService.blockUser(Number(tradeState.robloxUserId), botId);
      }, SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED * 1000);

      this.gameSessionManager.clearBotTrade(botId);
      this.log("info", `Trade state cleared after decline`, { botId });
    } catch (error) {
      this.log("error", `Error handling trade cancelled event`, { error });
    }
  }

  async validate(message: TradeCancelledMessage): Promise<boolean> {
    if (!message.botId) {
      this.log("warn", "Missing botId in trade cancelled message");
      return false;
    }

    return true;
  }
}
