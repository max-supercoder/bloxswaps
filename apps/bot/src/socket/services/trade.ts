import { TradeStatus, TradeRole, prisma, Trade } from '@bloxswaps/database';
import { userService } from './user.js';
import { TradeItems } from '../../types/structure.types.js';
import { inventoryService } from './inventory.js';
import { TradeCompleteSchema } from '../../schemas/trade.schema.js';

export const tradeService = {

  /**
   * Get a trade by id
   * @param tradeId Trade ID
   */
  getTradeById: async (tradeId: string) => {
    const trade = await prisma.trade.findUnique({
      where: { id: tradeId },
      include: {
        items: {
          include: {
            itemDetails: true,
            price: true
          }
        }
      }
    });
    return trade;
  },


  /**
   * Get trade details for a specific user
   * @param userId - The Roblox ID of the user to get the trade for
   * @returns The trade details if found, otherwise false
   */
  async getUserTrade(userId: string): Promise<any | false> {

    try {
      const user = await userService.getUser(userId);
      const trade = await prisma.trade.findFirst({
        where: {
          userId: user.id,
          status: TradeStatus.IN_PROGRESS
        },
        include: {
          items: {
            include: {
              itemDetails: true
            }
          }
        }
      });

      if (!trade || !user) {
        return {
          hasTrade: false,
          trade: null
        };
      }

      return {
        hasTrade: true,
        trade: {
          tradeId: String(trade.id),
          userId: trade.userId,
          items: this.formatTradeItems(trade.items)
        }
      };
    } catch (error) {
      console.error(`Failed to get trade for user ${userId}:`, error);
      throw error;
    }
  },

  /**
   * Format trade items from the TradeItem model into the categorized structure
   * @param tradeItems - Array of trade items including their itemDetails relation
   * @returns Formatted trade items categorized by direction (give/receive)
   */
  formatTradeItems(tradeItems: {
    itemDetails?: { inGameName: string },
    tradeRole: TradeRole,
    quantity: number
  }[]): TradeItems {
    // Create the expected format with giveItems and receiveItems categories
    const result: TradeItems = {
      giveItems: { Weapons: {} },
      receiveItems: { Weapons: {} }
    };

    // Skip processing if no items
    if (!tradeItems?.length) {
      return result;
    }

    // Filter out items with missing details first
    const validItems = tradeItems.filter(item => item.itemDetails?.inGameName);

    // Log any invalid items
    const invalidCount = tradeItems.length - validItems.length;
    if (invalidCount > 0) {
      console.warn(`Skipping ${invalidCount} trade items with missing details`);
    }

    // Process valid items more efficiently
    for (const item of validItems) {
      const { itemDetails, tradeRole, quantity } = item;
      const itemName = itemDetails!.inGameName;

      if (tradeRole === TradeRole.GIVE) {
        result.giveItems.Weapons[itemName] = quantity;
      } else if (tradeRole === TradeRole.RECEIVE) {
        result.receiveItems.Weapons[itemName] = quantity;
      } else {
        console.warn(`Unknown trade role for item: ${itemName}`, tradeRole);
      }
    }

    return result;
  },

  /**
   /**
   * Check if a bot has all the required items for a trade
   * @param botId The ID of the bot to check
   * @param tradeItems The items required for the trade
   * @returns True if the bot has all required items, false otherwise
   */
  // async botHasRequiredItems(botId: string, tradeItems: any[]): Promise<boolean> {
  //   try {
  //     // Filter only GIVE items
  //     const giveItems = tradeItems.filter(item => item.tradeRole === TradeRole.GIVE);

  //     if (giveItems.length === 0) {
  //       return true; // No items required
  //     }

  //     // Get the bot's inventory with related item details
  //     const botInventory = await prisma.botInventory.findMany({
  //       where: { botId },
  //       include: { itemDetails: true }
  //     });

  //     // Create a map of the bot's inventory for easy lookup
  //     const inventoryMap = new Map();
  //     botInventory.forEach(inv => {
  //       if (inv.itemDetails && inv.itemDetails.inGameName) {
  //         inventoryMap.set(inv.itemDetails.inGameName, inv.quantity);
  //       }
  //     });

  //     // Check if the bot has all required items in sufficient quantities
  //     for (const item of giveItems) {
  //       if (!item.itemDetails || !item.itemDetails.inGameName) {
  //         console.warn(`Item missing itemDetails or inGameName property: ${JSON.stringify(item)}`);
  //         continue;
  //       }

  //       const botQuantity = inventoryMap.get(item.itemDetails.inGameName) || 0;
  //       if (botQuantity < item.quantity) {
  //         console.log(`Bot ${botId} does not have enough ${item.itemDetails.inGameName}: has ${botQuantity}, needs ${item.quantity}`);
  //         return false;
  //       }
  //     }

  //     return true;
  //   } catch (error) {
  //     console.error(`Error checking if bot ${botId} has required items:`, error);
  //     return false;
  //   }
  // },
  /**
   * Update the status of a trade
   */
  updateTradeStatus: async (data: Trade) => {
    try {
      const { tradeId, status, userId } = TradeCompleteSchema.parse(data);

      // update the trade status
      await prisma.trade.update({
        where: { id: tradeId },
        data: { status }
      });

      // get the items from the trade
      const trade = await tradeService.getTradeById(tradeId);

      // giveItems = user -> site (increases user balance)
      const giveItems = trade?.items.filter(item => item.tradeRole === TradeRole.GIVE);
      // receiveItems = site -> user (decreases user balance)
      const receiveItems = trade?.items.filter(item => item.tradeRole === TradeRole.RECEIVE);

      const receiveItemsqty = receiveItems?.map(item => ({ itemDetailsId: item.itemDetailsId, quantity: item.quantity }));

      if (status === TradeStatus.COMPLETED) {
        // update the user balance
        const user = await userService.getUser(userId);

        const balance = user.siteBalance;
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


      // If trade is cancelled, restore available quantities
      if (status === TradeStatus.CANCELLED) {
        // Provide an empty array if receiveItemsqty is undefined
        await inventoryService.updateItemAvailability(receiveItemsqty || []);
        console.log('receiveItemsqty', receiveItemsqty);
      }
      return { success: true };

    } catch (error: any) {
      console.error('Trade status update error:', error);
      return { success: false, error: error.message };
    }
  }
};

