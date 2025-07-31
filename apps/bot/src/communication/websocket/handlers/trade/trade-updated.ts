import { TradeUpdatedMessage } from '../../../../socket/ws/schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles trade update events when items are added/removed
 */
export class TradeUpdatedHandler extends BaseEventHandler<TradeUpdatedMessage> {
  readonly eventName = 'trade_updated';

  async handle(message: TradeUpdatedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, userItems, gameData } = message;

      this.log('info', `Trade updated`, { 
        botId, 
        userItemsCount: userItems?.length || 0 
      });

      const botState = context.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log('warn', `No active trade found for bot`, { botId });
        return;
      }

      // Update trade state with new information
      const updatedTradeState = {
        ...botState.currentTrade,
        userItems: userItems || [],
        gameData,
        lastInteractionTime: Date.now()
      };

      context.gameSessionManager.setBotTrade(botId, updatedTradeState);

      this.log('info', `Trade state updated`, { 
        tradeId: updatedTradeState.tradeId,
        botId,
        userItemsCount: updatedTradeState.userItems.length
      });

    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeUpdatedMessage, context: EventContext): Promise<boolean> {
    if (!message.botId) {
      this.log('warn', 'Missing botId in trade update message');
      return false;
    }

    return true;
  }
}
