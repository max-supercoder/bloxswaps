import { BotWebSocket } from '../../types/connection.types.js';
import { Socket } from 'socket.io';
import { tradeService } from '../services/trade.js';
import { TradeComplete, TradeRequest, TradeResponse} from '../../types/structure.types.js';
import { sendResponse } from '../utils/websocket.utils.js';
import { prisma } from '../../db/prisma.js';

type TradeAcknowledgement = (response: { 
  success: boolean; 
  error?: string; 
  trade?: TradeResponse 
}) => void;

// Cache for next trade
let nextTradeCache: TradeResponse | null = null;
let lastCacheTime = 0;
const CACHE_DURATION = 5000; // 5 seconds

export const tradeHandler = {
  createTrade: (socket: Socket) => {
    socket.on('create_trade', async (userDetails, giveItems, receiveItems, ack: TradeAcknowledgement) => {
      try {
        if (!userDetails?.userId || !userDetails?.userName) {
          if (ack) ack({ success: false, error: 'MISSING_REQUIRED_FIELDS' });
          return;
        }

        if (!giveItems || !receiveItems) {
          if (ack) ack({ success: false, error: 'MISSING_ITEMS' });
          return;
        }

        console.log('Creating trade:', userDetails, giveItems, receiveItems);

        const request: TradeRequest = {
          userDetails,
          giveItems,
          receiveItems
        };

        await tradeService.addToQueue(request);
        if (ack) ack({ success: true });
      } catch (error) {
        console.error('Trade creation error:', error);
        if (ack) ack({ success: false, error: 'SERVER_ERROR' });
      }
    });
  },

  nextTrade: async (ws: BotWebSocket, data: any) => {
    try {
      // Extract the requestId from the incoming request
      const requestId = data.requestId;
      
      // Get the bot ID from the WebSocket connection
      const botId = ws.id;
      
      if (!botId) {
        console.warn('Bot ID not found in WebSocket connection');
        sendResponse(ws, 'next_trade_response', { 
          error: 'BOT_NOT_IDENTIFIED',
          requestId: requestId
        });
        return;
      }
      
      // Use cached trade if available and fresh
      const now = Date.now();
      if (nextTradeCache && (now - lastCacheTime) < CACHE_DURATION) {
        try {
          // We need to get the raw items from the database for this trade
          const tradeItems = await prisma.tradeItems.findMany({
            where: { tradeId: nextTradeCache.tradeId }
          });
          
          if (tradeItems.length > 0) {
            const canFulfill = await tradeService.botHasRequiredItems(botId, tradeItems);
            
            if (canFulfill) {
              sendResponse(ws, 'next_trade_response', { 
                trade: nextTradeCache,
                requestId: requestId // Include the original requestId
              });
              return;
            }
            // If bot can't fulfill the cached trade, continue to fetch a new one
          } else {
            // If no items found, the trade might have been completed already
            console.log(`No items found for cached trade ${nextTradeCache.tradeId}, invalidating cache`);
            nextTradeCache = null;
          }
        } catch (error) {
          console.error(`Error verifying cached trade for bot ${botId}:`, error);
          // Invalidate cache on error
          nextTradeCache = null;
        }
      }

      // Fetch new trade with bot ID
      const nextTrade = await tradeService.getNextTrade(botId);
      
      // Update cache if a trade was found
      if (nextTrade) {
        nextTradeCache = nextTrade;
        lastCacheTime = now;
      }
      
      sendResponse(ws, 'next_trade_response', { 
        trade: nextTrade,
        requestId: requestId // Include the original requestId
      });
    } catch (error) {
      console.error('Next trade error:', error);
      // Include requestId even in error responses
      if (data && data.requestId) {
        sendResponse(ws, 'next_trade_response', { 
          error: 'SERVER_ERROR',
          requestId: data.requestId
        });
      }
    }
  },
  
  updateTradeStatus: async (ws: BotWebSocket, data: TradeComplete) => {
    try {
      const { tradeId, status, reason } = data;
      console.log('Trade status update:', data);
      await tradeService.updateTradeStatus(tradeId, status, reason);
      
      // Invalidate cache when trade completes
      nextTradeCache = null;
      
      sendResponse(ws, 'trade_status_updated', {success: true});
    } catch (error) {
      console.error('Trade status update error:', error);
    }
  }
};  
