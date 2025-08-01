import { TradeStatus } from '@bloxswaps/database';
import { BotManager } from '../../../../bot-management/core/bot.manager.js';
import { TradeCompletedMessage } from '../../schemas/index.js';
import { BaseEventHandler, EventContext } from '../base-handler.js';

/**
 * Handles trade completion events
 * Gets emitted when a trade is completed
 */
export class TradeCompletedHandler extends BaseEventHandler<TradeCompletedMessage> {
  readonly eventName = 'trade_completed';

  async handle(message: TradeCompletedMessage, context: EventContext): Promise<void> {
    try {
      const { botId } = message;
      
      this.log('info', `Trade completed`, { botId });

      const botManager = BotManager.getInstance();
      const botState = context.gameSessionManager.getBotState(botId);
      const bot = await botManager.db.getBotById(botId);

      if (!botState?.currentTrade || !bot) {
        this.log('error', `Missing bot state or bot data`, { 
          botId, 
          hasState: !!botState?.currentTrade,
          hasBot: !!bot
        });
        return;
      }

      const tradeState = botState.currentTrade;

      // Update trade status to completed
      if (tradeState.tradeId) {
        await context.tradeService.updateTradeStatus({
          id: tradeState.tradeId,
          status: TradeStatus.COMPLETED,
        });
      }

      // Clear the trade state
      context.gameSessionManager.clearBotTrade(botId);

      // Request updated inventory from bot after a delay
      setTimeout(async () => {
        try {
          const inventoryResponse = await context.gameSessionManager.getUserInventory(botId, botId);
          
          if (inventoryResponse.success && inventoryResponse.data?.inventory) {
            // Update bot inventory in database
            await context.inventoryService.syncBotInventory({
              id: botId,
              name: bot.name,
              inventory: inventoryResponse.data.inventory,
              game: 'MM2'
            });

            this.log('info', `Bot inventory updated after trade completion`, { 
              botId, 
              itemCount: Object.keys(inventoryResponse.data.inventory).length 
            });
          }
        } catch (error) {
          this.log('error', `Failed to update bot inventory after trade`, { botId, error });
        }
      }, 5000);

      this.log('info', `Trade completion handled successfully`, { 
        tradeId: tradeState.tradeId,
        botId,
        userId: tradeState.userId
      });

    } catch (error) {
      await this.handleError(error, context);
    }
  }

  async validate(message: TradeCompletedMessage, context: EventContext): Promise<boolean> {
    if (!message.botId) {
      this.log('warn', 'Missing botId in trade completed message');
      return false;
    }

    return true;
  }
}
