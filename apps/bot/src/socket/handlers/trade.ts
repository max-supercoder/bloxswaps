import { tradeService } from '../services/trade.js';
import { inventoryService } from '../services/inventory.js';
import { TradeComplete, TradeRequest, TradeResponse } from '../../types/structure.types.js';
import { TradeStatus } from '@bloxswaps/database';
import { kickPlayer } from '../../bot-management/socials.js';

type TradeAcknowledgement = (response: {
  success: boolean;
  error?: string;
  trade?: TradeResponse
}) => void;

export const tradeHandler = {
  /**
   * Create a trade
   */

  createTrade: async (userId: string, giveItems: any, receiveItems: any, ack: TradeAcknowledgement) => {
    try {
      if (!userId) {
        if (ack) ack({ success: false, error: 'MISSING_REQUIRED_FIELDS' });
        return;
      }

      if (!giveItems || !receiveItems) {
        if (ack) ack({ success: false, error: 'MISSING_ITEMS' });
        return;
      }

      console.log('Creating trade:', userId, giveItems, receiveItems);

      const request: TradeRequest = {
        userId,
        giveItems,
        receiveItems,
      };

      const trade = await tradeService.addToQueue(request);
      await inventoryService.updateItemAvailability(Number(trade.id), 'reserve');
      if (ack) ack({ success: true });
    } catch (error) {
      console.error('Trade creation error:', error);
      if (ack) ack({ success: false, error: 'SERVER_ERROR' });
    }
  },


  /**
   * Get the user's trade
   * @param userId User ID
   */
  userActiveTrade: async (botId: string, userId: string) => {
    try {
      const userTrade = await tradeService.getUserTrade(userId);
      if (!userTrade) {
        await kickPlayer(botId, userId);
        return { success: false, message: 'No trade found for this user' };
      } else {
        return { success: true, trade: userTrade };
      }
    } catch (error: any) {
      console.error('Error fetching user trade:', error);
      return { success: false, error: error.message };
    }
  },

  // nextTrade: async (botId: string, game: string, data: any) => {
  //   try {
  //     // Extract the requestId from the incoming request
  //     const requestId = data.requestId;
  //     if (!botId) {
  //       console.warn('Bot ID not provided');
  //       sendMessage(botId, 'next_trade_response', {
  //         error: 'BOT_NOT_IDENTIFIED',
  //         requestId: requestId
  //       });
  //       return;
  //     }

  //     // Get the next suitable trade (already filtered by the service)
  //     const trade = await tradeService.getNextTrade(botId);

  //     // If no suitable trade found, return null
  //     if (!trade) {
  //       console.log('No suitable trade found');
  //       sendMessage(botId, 'next_trade_response', {
  //         trade: null,
  //         requestId: requestId
  //       });
  //       return;
  //     }

  //     // Send the trade to the bot
  //     sendMessage(botId, 'next_trade_response', {
  //       trade: trade,
  //       requestId: requestId
  //     });
  //   } catch (error) {
  //     console.error('Next trade error:', error);
  //     // Include requestId even in error responses
  //     if (data && data.requestId) {
  //       sendMessage(botId, 'next_trade_response', {
  //         error: 'SERVER_ERROR',
  //         requestId: data.requestId
  //       });
  //     }
  //   }
  // },

  updateTradeStatus: async (botId: string, userId: string, data: TradeComplete) => {
    try {
      const { tradeId, status } = data;

      console.log('Trade status update:', data);

      await tradeService.updateTradeStatus(Number(tradeId), status);

      await kickPlayer(botId, userId);
      // If trade is cancelled, restore available quantities
      if (status === TradeStatus.CANCELLED) {
        await inventoryService.updateItemAvailability(Number(tradeId), 'cancel');
      }
    } catch (error: any) {
      console.error('Trade status update error:', error);
    }
  }
};  
