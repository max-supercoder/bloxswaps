import { TradeStatus } from '@bloxswaps/database';
import { BotManager } from '../../../../bot-management/core/bot.manager.js';
import { TradeTimeoutService } from '../../../../services/trade-timeout.service.js';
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

      const [botState, bot] = await Promise.all([
        context.gameSessionManager.getBotState(botId),
        BotManager.getInstance().db.getBotById(botId),
      ]);

      if (!botState?.currentTrade || !bot) {
        this.log('error', `Missing bot state or bot data`, {
          botId,
          hasState: !!botState?.currentTrade,
          hasBot: !!bot,
        });
        return;
      }

      const tradeState = botState.currentTrade;

      // Cancel trade timeout - trade completed successfully
      TradeTimeoutService.getInstance().cancelTradeTimeout(tradeState.tradeId);

      Promise.all([
        context.tradeService.updateTradeStatus({
          id: tradeState.tradeId,
          status: TradeStatus.COMPLETED,
        }),
        context.gameSessionManager.getUserInventory(botId, tradeState.robloxUsername).then((inventoryResponse) => {
          if (inventoryResponse.success && inventoryResponse.data?.inventory) {
            context.inventoryService.updateUserInventory(tradeState.userId, inventoryResponse.data.inventory);
          }
        }).catch((error) => {
          this.log('error', `Failed to update user inventory after trade`, { botId, error });
        }),
        context.gameSessionManager.getUserInventory(botId, bot.name).then((inventoryResponse) => {
          if (inventoryResponse.success && inventoryResponse.data?.inventory) {
            context.inventoryService.syncBotInventory({
              id: botId,
              name: bot.name,
              inventory: inventoryResponse.data.inventory,
              game: 'MM2',
            });
          }
        }).catch((error) => {
          this.log('error', `Failed to update bot inventory after trade`, { botId, error });
        }),
      ]);


      context.gameSessionManager.clearBotTrade(botId);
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
