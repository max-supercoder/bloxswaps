import { MESSAGE_TYPES } from '../../../../constants/messaging.constants.js';
import { TradeAcceptRequestedMessage } from '../../schemas/index.js';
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

      // First, check if the trade is still active in the database
      const dbTrade = await context.tradeService.getTradeById(tradeState.tradeId, true);
      if (!dbTrade) {
        this.log('warn', `Trade no longer active in database`, {
          botId,
          tradeId: tradeState.tradeId
        });

        // Trade was cancelled/completed, decline it in game session
        await context.gameSessionManager.declineTrade(botId);
        await context.gameSessionManager.sendUserMessage(
          botId,
          MESSAGE_TYPES.TRADE_CANCELLED,
          tradeState.robloxUsername
        );
        context.gameSessionManager.clearBotTrade(botId);
        return;
      }

      // // Disabled: validate user offer items match expected (AM testing)
      const expectedItems = tradeState.expectedItems;
      const userItems = tradeItems.receiveItems || [];

      const hasAllItems = expectedItems.every(expectedItem => {
        // adop me uses displayName for the trade items
        const userItem = userItems.find(item => item.name === expectedItem.name || item.name.toLowerCase() === expectedItem?.displayName?.toLowerCase());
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
          MESSAGE_TYPES.EXTRA_ITEMS,
          tradeState.robloxUsername,
          'Please add the correct items to the trade.'
        );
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
      this.log('warn', 'Missing required fields in trade accept request', {
        hasBotId: !!message.botId,
        hasTradeItems: !!message.tradeItems
      });
      return false;
    }

    return true;
  }
}
