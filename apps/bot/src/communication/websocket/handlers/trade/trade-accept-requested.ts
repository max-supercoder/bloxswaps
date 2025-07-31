import { TradeStatus } from '@bloxswaps/database';
import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { TradeAcceptRequestedMessage } from '../../../../socket/ws/schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles trade accept requests from users
 * This happens when a user accepts a trade request
 */
export class TradeAcceptRequestedHandler extends BaseEventHandler<TradeAcceptRequestedMessage> {
  readonly eventName = 'trade_accept_requested';

  async handle(message: TradeAcceptRequestedMessage, context: EventContext): Promise<void> {
    try {
      const { botId, tradeItems } = message;

      this.log('info', `Trade accept requested`, { botId });

      const botState = context.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) {
        this.log('error', `No active trade found for bot`, { botId });
        return;
      }

      const tradeState = botState.currentTrade;

      // Validate that user has added the correct items
      const expectedItems = tradeState.expectedItems;
      const userItems = tradeItems.receiveItems || [];

      const hasAllItems = expectedItems.every(expectedItem => {
        const userItem = userItems.find(item => item.name === expectedItem.name);
        return userItem && userItem.quantity >= expectedItem.quantity;
      });

      if (!hasAllItems) {
        this.log('warn', `User missing required items`, { 
          botId, 
          tradeId: tradeState.tradeId,
          expectedItems: expectedItems.length,
          userItems: userItems.length
        });

        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.MISSING_ITEMS,
          tradeState.username,
          'Please add the correct items to the trade.'
        );
        return;
      }

      // Accept the trade
      await context.gameSessionManager.acceptTrade(botId);
      
      // Update trade status in database
      if (tradeState.tradeId) {
        await context.tradeService.updateTradeStatus({
          id: tradeState.tradeId,
          status: TradeStatus.COMPLETED
        });

        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.THANK_YOU,
          tradeState.username
        );

        this.log('info', `Trade accepted and completed`, { 
          tradeId: tradeState.tradeId, 
          botId,
          userId: tradeState.userId
        });
      }

    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeAcceptRequestedMessage, context: EventContext): Promise<boolean> {
    if (!message.botId || !message.tradeItems) {
      this.log('warn', 'Missing required fields in trade accept request', {
        hasBotId: !!message.botId,
        hasTradeItems: !!message.tradeItems
      });
      return false;
    }

    return true;
  }
}
