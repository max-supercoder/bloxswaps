import {
  TradeItems,
  CategoryInventoryMap
} from '../../types/structure.types.js';
import { TradeStatus, TradeRole, prisma } from '@bloxswaps/database';
import { userService } from './user.js';
export const tradeService = {

  /**
   * Get a trade by id
   * @param tradeId Trade ID
   */
  getTradeById: async (tradeId: string) => {
    const trade = await prisma.trade.findUnique({
      where: { id: Number(tradeId) },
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

      if (!trade) {
        return false;
      }

      return {
        tradeId: String(trade.id),
        userId: trade.userId,
        items: this.formatTradeItems(trade.items)
      };
    } catch (error) {
      console.error(`Failed to get trade for user ${userId}:`, error);
      throw error;
    }
  },

  /**
   * Format trade items from the TradeItem model into the categorized structure
   */
  formatTradeItems(tradeItems: any[]): TradeItems {
    // Create the expected format with giveItems and receiveItems categories
    const result = {
      giveItems: {
        Weapons: {} // Initialize Weapons object
      } as CategoryInventoryMap,
      receiveItems: {
        Weapons: {} // Initialize Weapons object
      } as CategoryInventoryMap
    };

    // Process items into the expected format
    tradeItems.forEach(item => {
      if (item.itemDetails) {
        const itemName = item.itemDetails.inGameName;

        // For MM2, all items are weapons
        if (item.tradeRole === TradeRole.GIVE) {
          result.giveItems.Weapons[itemName] = item.quantity;
        } else if (item.tradeRole === TradeRole.RECEIVE) {
          result.receiveItems.Weapons[itemName] = item.quantity;
        }
      }
    });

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
   * Update trade status in the database
   * @param tradeId - The ID of the trade to update
   * @param status - The new status to set
   */
  async updateTradeStatus(tradeId: number, status: TradeStatus) {
    try {
      // Simply update the status of the trade
      await prisma.trade.update({
        where: { id: tradeId },
        data: { status }
      });
    } catch (error) {
      console.error(`Failed to update trade ${tradeId} status:`, error);
      throw error;
    }
  }
};

