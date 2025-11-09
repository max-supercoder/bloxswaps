import { ServiceFactory } from "../../../../bot-management/socials/utils/service.factory.js";
import { MESSAGE_TYPES } from "../../../../constants/messaging.constants.js";
import { RobloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { TradeTimeoutService } from "../../../../services/trade-timeout.service.js";
import { TradeCancelledMessage } from "../../schemas/index.js";
import { BaseEventHandler, EventContext } from "../base-handler.js";

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 */
export class TradeCancelledHandler extends BaseEventHandler<TradeCancelledMessage> {
  readonly eventName = "trade_cancelled";

  async handle(message: TradeCancelledMessage, context: EventContext): Promise<void> {
    try {
      const { botId } = message;

      this.log("info", `Trade cancelled`, { botId });

      const botState = context.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log("warn", `No active trade found for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Cancel trade timeout - trade was cancelled/declined
      TradeTimeoutService.getInstance().cancelTradeTimeout(tradeState.tradeId);

      // Update trade status in database and trigger centralized recalculation
      if (tradeState.tradeId) {
        // tradeState.tradeId is a botTrade id; fetch to get the parent trade id
        const botTrade = await context.tradeService.getBotTradeById(tradeState.tradeId);
        if (!botTrade) {
          this.log("error", `No bot trade found for trade`, { tradeId: tradeState.tradeId });
          return;
        }

        await Promise.all([
          context.tradeService.cancelEntireTrade(botTrade.trade.id, "Trade cancelled/declined"),
          context.gameSessionManager.sendUserMessage(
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

      // Block user after trade cancellation/completion (unless they're an admin)
      try {
        const cookieManager = ServiceFactory.getInstance().getService("cookieManager");
        const cookie = await cookieManager.getValidCookie(botId);

        if (cookie) {
          const wasBlocked = await RobloxBlockQueueService.getInstance().blockUser(
            Number(tradeState.robloxUserId),
            cookie.cookie,
            botId,
            { robloxUsername: tradeState.robloxUsername },
          );

          if (wasBlocked) {
            this.log("info", `Successfully queued block for user after trade cancellation`, {
              robloxUsername: tradeState.robloxUsername,
              userId: tradeState.userId,
            });
          } else {
            this.log("info", `Skipped blocking admin user after trade cancellation`, {
              robloxUsername: tradeState.robloxUsername,
              userId: tradeState.userId,
            });
          }
        } else {
          this.log("error", `No valid cookie found for bot ${botId}`);
        }
      } catch (error) {
        this.log("error", `Failed to block user after trade cancellation`, {
          robloxUsername: tradeState.robloxUsername,
          userId: tradeState.userId,
          error,
        });
      }

      // Clear trade state after a delay
      setTimeout(() => {
        context.gameSessionManager.clearBotTrade(botId);
        this.log("info", `Trade state cleared after decline`, { botId });
      }, 5000);
    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeCancelledMessage, _context: EventContext): Promise<boolean> {
    if (!message.botId) {
      this.log("warn", "Missing botId in trade cancelled message");
      return false;
    }

    return true;
  }
}
