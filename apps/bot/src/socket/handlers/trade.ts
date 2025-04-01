import { tradeService } from '../services/trade.js';
import { inventoryService } from '../services/inventory.js';
import { TradeComplete } from '../../types/structure.types.js';
import { TradeCompleteSchema } from '../../schemas/trade.schema.js';


export const tradeHandler = {

  /**
   * Get the user's trade
   * @param userId User ID
   */
  userActiveTrade: async (userId: string) => {
    try {
      const userTrade = await tradeService.getUserTrade(userId);
      if (!userTrade) {
        return {
          hasTrade: false,
          trade: null
        };
      } else {
        return {
          hasTrade: true,
          trade: userTrade
        };
      }
    } catch (error: any) {
      console.error(`[TRADE] Error fetching user trade for ${userId}:`, error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Update the status of a trade
   */
  updateTradeStatus: async (data: TradeComplete) => {
    try {
      const { tradeId, status } = TradeCompleteSchema.parse(data);

      await tradeService.updateTradeStatus(Number(tradeId), status);

      // If trade is cancelled, restore available quantities
      if (status === "CANCELLED") {
        await inventoryService.updateItemAvailability(Number(tradeId));
      }
      return { success: true };

    } catch (error: any) {
      console.error('Trade status update error:', error);
      return { success: false, error: error.message };
    }
  }
};  
