import { getBotManager } from '../../../bot-management/bot.manager.js';
import { KickUserMessage, UserStatusMessage } from '../schemas/index.js';
import { handleFraudDetection } from '../utils/fraud-detection.js';
import { wsManager } from '../utils/websocket.utils.js';
import { EventHandler, EventHandlerContext } from './types.js';

export const userHandler: EventHandler = {
  name: 'user',

  events: {
    user_status: async (message: UserStatusMessage, context: EventHandlerContext) => {
      // Check if this is a bot user
      const bot = await getBotManager().db.getBotById(message.userId);
      if (bot) {
        wsManager.sendMessage(context.senderId, message.messageId || '', {
          hasTrade: false,
          hasPendingRequest: false,
          roles: [],
          fraud: false,
          fraudReason: ''
        });
        return;
      }

      const userActiveTrade = await context.tradeService.getUserTrade(message.userId);
      const userPendingInventory = await context.inventoryService.recentInventoryRequest(message.userId);

      let fraud = false;
      let fraudReason = '';

      // FRAUD CHECK: If user has an in-progress trade, check if it would make their balance negative
      if (userActiveTrade && userActiveTrade.hasTrade && userActiveTrade.trade) {
        // Fetch full trade details (with prices)
        if (userActiveTrade.trade) {
          const trade = await context.tradeService.getTradeById(userActiveTrade.trade.id, true);
          if (trade) {
            const fraudCheckResult = await handleFraudDetection(trade, message.userId);

          if (fraudCheckResult.isFraud) {
              fraud = true;
              fraudReason = fraudCheckResult.reason;
            }
          }
        }
      }

      // Send response with messageId for callback
      if (message.messageId) {
        wsManager.sendMessage(context.senderId, message.messageId, {
          ...userActiveTrade,
          ...userPendingInventory,
          fraud
        });
      }

      // Check if user should be kicked
      const shouldKick = (!userActiveTrade || (!userActiveTrade.hasTrade && !userPendingInventory.hasPendingRequest && !userActiveTrade?.roles.includes('ADMIN'))) || fraud;

      if (shouldKick) {
        const source = message.source || 'main';
        const reason = fraud ? fraudReason : 'No trade and no pending inventory';
        console.log(`[KICK] [${source.toUpperCase()}] Queuing kick for user ${message.userId} because ${reason}`);
        await context.kickManager.queueKickOperation(message.userId, context.senderId, reason);
      } else if (message.source === 'lobby_monitor') {
        // Log when lobby monitor finds eligible users (for debugging)
        console.log(`[LOBBY_MONITOR] User ${message.userId} is eligible to stay (hasTrade: ${userActiveTrade.hasTrade}, hasPendingRequest: ${userPendingInventory.hasPendingRequest}, isAdmin: ${userActiveTrade.roles.includes('ADMIN')})`);
      }
    },

    kick_user: async (message: KickUserMessage, context: EventHandlerContext) => {
      // SAFE KICK: Only kick if user doesn't have active trade or pending inventory
      // This prevents conflicts with other kicking logic
      const userActiveTrade = await context.tradeService.getUserTrade(message.userId);
      const userPendingInventory = await context.inventoryService.recentInventoryRequest(message.userId);

      // Only proceed with kick if user truly has no business being here
      const safeToKick = !userActiveTrade || (!userActiveTrade.hasTrade && !userPendingInventory.hasPendingRequest && !userActiveTrade?.roles.includes('ADMIN'));

      if (safeToKick) {
        const reason = message.reason || 'Validation failed';
        console.log(`[KICK] [VALIDATION] Queuing kick for user ${message.userId} - ${reason}`);
        await context.kickManager.queueKickOperation(message.userId, context.senderId, reason);
      } else {
        // Log why we're NOT kicking (for debugging)
        console.log(`[KICK] [VALIDATION] NOT kicking user ${message.userId} - has trade: ${userActiveTrade.hasTrade}, has pending: ${userPendingInventory.hasPendingRequest}, is admin: ${userActiveTrade.roles.includes('ADMIN')}`);
      }
    }
  } as any // Type assertion needed due to Record constraint
};
