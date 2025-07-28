import { CheckTradeStatusMessage, UpdateTradeStatusMessage } from '../schemas/index.js';
import { performFraudCheck } from '../utils/fraud-detection.js';
import { wsManager } from '../utils/websocket.utils.js';
import { EventHandler, EventHandlerContext } from './types.js';

export const tradeHandler: EventHandler = {
  name: 'trade',

  events: {
    check_trade_status: async (message: CheckTradeStatusMessage, context: EventHandlerContext) => {
      const trade = await context.tradeService.getTradeById(message.tradeId, true);
      let decline = false;
      if (trade) {
        const { isFraud } = await performFraudCheck(trade);
        decline = isFraud;
      } else {
        decline = true;
      }
      wsManager.sendMessage(context.senderId, message.messageId || '', { decline });
    },

    update_trade_status: async (message: UpdateTradeStatusMessage, context: EventHandlerContext) => {
      await context.tradeService.updateTradeStatus({
        id: message.tradeId,
        status: message.status,
        userId: message.userId,
        reason: message.reason,
      });
      console.log(`[KICK] Queuing kick for user ${message.userId} because trade status updated ${message.status}`);
      // Add delay before queuing the kick
      setTimeout(async () => {
        await context.kickManager.queueKickOperation(message.userId, context.senderId, `Trade status updated: ${message.status}`);
      }, 3000);
    }
  } as any // Type assertion needed due to Record constraint
};
