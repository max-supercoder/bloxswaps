import { TradeStatus } from '@bloxswaps/database';
import { BotManager } from '../../../../bot-management/core/bot.manager.js';
import { ServiceFactory } from '../../../../bot-management/socials/utils/service.factory.js';
import { RobloxBlockQueueService } from '../../../../services/roblox-block-queue.service.js';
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

      const [botState, bot, cookie] = await Promise.all([
        context.gameSessionManager.getBotState(botId),
        BotManager.getInstance().db.getBotById(botId),
        ServiceFactory.getInstance().getService('cookieManager').getValidCookie(botId),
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

      if (cookie) {
        console.log('blocking user', tradeState.robloxUserId);
        try {
          const wasBlocked = await RobloxBlockQueueService.getInstance().blockUser(
            Number(tradeState.robloxUserId),
            cookie.cookie,
            botId,
            { robloxUsername: tradeState.robloxUsername }
          );

          if (wasBlocked) {
            this.log('info', `Successfully queued block for user after trade completion`, {
              robloxUsername: tradeState.robloxUsername,
              userId: tradeState.userId,
            });
          } else {
            this.log('info', `Skipped blocking admin user after trade completion`, {
              robloxUsername: tradeState.robloxUsername,
              userId: tradeState.userId,
            });
          }
        } catch (error) {
          this.log('error', `Failed to add user to block queue`, { botId, error });
        }
      }

      Promise.all([
        context.tradeService.updateTradeStatus({
          id: tradeState.tradeId,
          status: TradeStatus.COMPLETED,
        }),
        context.gameSessionManager.getUserInventory(botId, tradeState.robloxUsername).then((inventoryResponse) => {
          if (inventoryResponse.success && inventoryResponse.data?.inventory) {
            context.inventoryService.updateUserInventory(tradeState.robloxUserId, inventoryResponse.data.inventory);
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
        context.gameSessionManager.sendUserMessage(botId, 'general_message', bot.name ,'is now available for trade.')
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
