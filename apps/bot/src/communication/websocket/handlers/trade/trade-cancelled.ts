import { TradeStatus } from '@bloxswaps/database';
import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { TradeTimeoutService } from '../../../../services/trade-timeout.service.js';
import { TradeCancelledMessage } from '../../schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles trade cancellation events
 * Gets emitted when a trade is cancelled/declined
 */
export class TradeCancelledHandler extends BaseEventHandler<TradeCancelledMessage> {
  readonly eventName = 'trade_cancelled';

  async handle(message: TradeCancelledMessage, context: EventContext): Promise<void> {
    try {
      const { botId } = message;

      this.log('info', `Trade cancelled`, { botId });

      const botState = context.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log('warn', `No active trade found for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Cancel trade timeout - trade was cancelled/declined
      TradeTimeoutService.getInstance().cancelTradeTimeout(tradeState.tradeId);

      // Update trade status in database
      if (tradeState.tradeId) {
        await Promise.all([
          context.tradeService.updateTradeStatus({
            id: tradeState.tradeId,
            status: TradeStatus.CANCELLED,
          }),
          context.gameSessionManager.sendUserMessage(
            botId,
            MESSAGE_TYPES.TRADE_CANCELLED,
            tradeState.robloxUsername
          )
        ]);

        this.log('info', `Trade declined and cancelled`, { 
          tradeId: tradeState.tradeId,
          botId,
          userId: tradeState.userId
        });
      }

      // Clear trade state after a delay
      setTimeout(() => {
        context.gameSessionManager.clearBotTrade(botId);
        this.log('info', `Trade state cleared after decline`, { botId });
      }, 5000);

    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeCancelledMessage, _context: EventContext): Promise<boolean> {
    if (!message.botId) {
      this.log('warn', 'Missing botId in trade cancelled message');
      return false;
    }

    return true;
  }
}
