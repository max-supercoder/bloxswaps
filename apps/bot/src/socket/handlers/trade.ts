import { TradeRole } from '@bloxswaps/database';
import { TradeCompleteSchema } from '../../schemas/trade.schema.js';
import { TradeComplete } from '../../types/structure.types.js';
import { inventoryService } from '../services/inventory.js';
import { tradeService } from '../services/trade.js';
import { userService } from '../services/user.js';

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
      const { tradeId, status, userId } = TradeCompleteSchema.parse(data);

      await tradeService.updateTradeStatus(Number(tradeId), status);


      if (status === 'COMPLETED') {
        // update the user balance
        const user = await userService.getUser(userId);

        const balance = user.siteBalance;

        // get the items from the trade
        const trade = await tradeService.getTradeById(Number(tradeId));

        // giveItems = user -> site (increases user balance)
        const giveItems = trade?.items.filter(item => item.tradeRole === TradeRole.GIVE);
        // receiveItems = site -> user (decreases user balance)
        const receiveItems = trade?.items.filter(item => item.tradeRole === TradeRole.RECEIVE);

        // User gives items to site = add value to balance (using buy price)
        const givenItemsValue = giveItems?.reduce((total, item) =>
          total + (item.price.buyPrice.toNumber() * item.quantity), 0) || 0;

        // User receives items from site = subtract value from balance (using sell price)
        const receivedItemsValue = receiveItems?.reduce((total, item) =>
          total + (item.price.sellPrice.toNumber() * item.quantity), 0) || 0;

        // Calculate the net value change (need to convert Decimal to Number for calculation)
        const balanceNumber = typeof balance === 'object' && 'toNumber' in balance ?
          balance.toNumber() : Number(balance);

        // User balance increases when giving items, decreases when receiving items
        const newBalance = balanceNumber + givenItemsValue - receivedItemsValue;

        // Update user's site balance in the database
        await userService.updateUserBalance(user.id, newBalance);
      }

      inventoryService.createInventoryRequest(userId);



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
