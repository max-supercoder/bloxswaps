import {
  TradeRequest,
  TradeItems,
  TradeResponse,
  CategoryInventoryMap,
  ItemDetails
} from '../../types/structure.types.js';
import { Status, ItemCategory, TradeRole, prisma } from '@bloxswaps/database';

export const tradeService = {
  utils: {
    createEmptyItemsByCategory(): CategoryInventoryMap {
      // Create an object with all ItemCategory enum values as keys
      const categories = Object.fromEntries(
        Object.values(ItemCategory).map(category => [category, {}])
      ) as CategoryInventoryMap;

      return categories;
    },

    createEmptyTradeItems(): TradeItems {
      return {
        giveItems: this.createEmptyItemsByCategory(),
        receiveItems: this.createEmptyItemsByCategory()
      };
    }
  },

  /**
   * Add a new trade to the queue
   */
  async addToQueue(request: TradeRequest) {
    try {
      const { userId, giveItems, receiveItems } = request;

      // Step 1: Collect all item names that need to be looked up
      const itemNamesToLookup = [];

      // Collect item names from giveItems
      for (const [categoryKey, items] of Object.entries(giveItems)) {
        for (const [itemName, quantity] of Object.entries(items)) {
          if (quantity > 0) {
            itemNamesToLookup.push(itemName);
          }
        }
      }

      // Collect item names from receiveItems
      for (const [categoryKey, items] of Object.entries(receiveItems)) {
        for (const [itemName, quantity] of Object.entries(items)) {
          if (quantity > 0) {
            itemNamesToLookup.push(itemName);
          }
        }
      }

      // Step 2: Make a single batch query to get all items at once
      const allItemDetails = await prisma.itemDetails.findMany({
        where: { inGameName: { in: itemNamesToLookup } }
      });

      // Step 3: Create a map for fast lookups
      const itemDetailsMap: Record<string, any> = {};
      allItemDetails.forEach(item => {
        itemDetailsMap[item.inGameName] = item;
      });

      // Step 4: Get the latest global price to use (this is a temporary solution)
      // In a production environment, each item would have its own price or price category
      const latestPrice = await prisma.price.findFirst({
        orderBy: { createdAt: 'desc' }
      });

      if (!latestPrice) {
        throw new Error('No price records found in the system');
      }

      // Step 5: Create the trade items
      const tradeItems = [];

      // Process giveItems
      for (const [categoryKey, items] of Object.entries(giveItems)) {
        for (const [itemName, quantity] of Object.entries(items)) {
          if (quantity > 0) {
            const itemDetails = itemDetailsMap[itemName];

            if (itemDetails) {
              tradeItems.push({
                quantity,
                tradeRole: TradeRole.GIVE,
                itemDetailsId: itemDetails.id,
                priceId: latestPrice.id // Reference the existing price
              });
            } else {
              console.warn(`Item ${itemName} not found in database`);
            }
          }
        }
      }

      // Process receiveItems
      for (const [categoryKey, items] of Object.entries(receiveItems)) {
        for (const [itemName, quantity] of Object.entries(items)) {
          if (quantity > 0) {
            const itemDetails = itemDetailsMap[itemName];

            if (itemDetails) {
              tradeItems.push({
                quantity,
                tradeRole: TradeRole.RECEIVE,
                itemDetailsId: itemDetails.id,
                priceId: latestPrice.id // Reference the existing price
              });
            } else {
              console.warn(`Item ${itemName} not found in database`);
            }
          }
        }
      }

      // Step 6: Create the Trade record with all trade items
      const trade = await prisma.trade.create({
        data: {
          userId: userId,
          status: Status.IN_PROGRESS,
          items: {
            create: tradeItems
          }
        },
        include: {
          items: {
            include: {
              itemDetails: true
            }
          }
        }
      });

      console.info(`Created new trade for user ${userId}`);
      return trade;
    } catch (error) {
      console.error('Failed to add trade to queue:', error);
      throw error;
    }
  },

  /**
   * Get trade details for a specific user
   */
  async getUserTrade(userId: string): Promise<any | false> {
    try {
      const trade = await prisma.trade.findFirst({
        where: {
          userId,
          status: Status.IN_PROGRESS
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
        console.debug(`No active trade found for user ${userId}`);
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
    const result = this.utils.createEmptyTradeItems();

    // Group items by trade role (GIVE or RECEIVE)
    tradeItems.forEach(item => {
      if (item.itemDetails && item.itemDetails.category) {
        const category = item.itemDetails.category as ItemCategory;
        const itemName = item.itemDetails.inGameName;

        if (item.tradeRole === TradeRole.GIVE) {
          result.giveItems[category][itemName] = item.quantity;
        } else if (item.tradeRole === TradeRole.RECEIVE) {
          result.receiveItems[category][itemName] = item.quantity;
        }
      }
    });

    return result;
  },

  /**
   * Check if a bot has all the required items for a trade
   * @param botId The ID of the bot to check
   * @param tradeItems The items required for the trade
   * @returns True if the bot has all required items, false otherwise
   */
  async botHasRequiredItems(botId: string, tradeItems: any[]): Promise<boolean> {
    try {
      // Filter only GIVE items
      const giveItems = tradeItems.filter(item => item.tradeRole === TradeRole.GIVE);

      if (giveItems.length === 0) {
        return true; // No items required
      }

      // Get the bot's inventory with related item details
      const botInventory = await prisma.botInventory.findMany({
        where: { botId },
        include: { itemDetails: true }
      });

      // Create a map of the bot's inventory for easy lookup
      const inventoryMap = new Map();
      botInventory.forEach(inv => {
        if (inv.itemDetails && inv.itemDetails.inGameName) {
          inventoryMap.set(inv.itemDetails.inGameName, inv.quantity);
        }
      });

      // Check if the bot has all required items in sufficient quantities
      for (const item of giveItems) {
        if (!item.itemDetails || !item.itemDetails.inGameName) {
          console.warn(`Item missing itemDetails or inGameName property: ${JSON.stringify(item)}`);
          continue;
        }

        const botQuantity = inventoryMap.get(item.itemDetails.inGameName) || 0;
        if (botQuantity < item.quantity) {
          console.log(`Bot ${botId} does not have enough ${item.itemDetails.inGameName}: has ${botQuantity}, needs ${item.quantity}`);
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error(`Error checking if bot ${botId} has required items:`, error);
      return false;
    }
  },

  /**
   * Get the next trade in queue by createdAt timestamp
   * @param botId The ID of the bot requesting the trade
   */
  /** 
    async getNextTrade(botId: string): Promise<TradeResponse | null> {
      try {
        // Get all IN_PROGRESS trades ordered by createdAt
        const trades = await prisma.trade.findMany({
          where: {
            status: TradeStatus.IN_PROGRESS
          },
          orderBy: { createdAt: 'asc' },
          include: {
            items: {
              include: {
                itemDetails: true
              }
            }
          }
        });
  
        if (!trades || trades.length === 0) {
          return null;
        }
  
        // Find the first trade that the bot can fulfill
        for (const trade of trades) {
          // Check if the bot has all required items for the trade's items
          const canFulfill = await this.botHasRequiredItems(botId, trade.items);
  
          if (canFulfill) {
            console.log(`Bot ${botId} can fulfill trade ${trade.id}`);
  
            // Format the trade for the response
            return {
              tradeId: String(trade.id), // Convert number to string for API consistency
              userId: trade.userId,
              items: this.formatTradeItems(trade.items),
              game: "default" // Default game value for backward compatibility
            };
          }
        }
        // No suitable trade found for this bot
        console.log(`No suitable trade found for bot ${botId}`);
        return null;
      } catch (error) {
        console.error('Failed to get next trade:', error);
        throw error;
      }
    }, 
*/

  /**
   * Update trade status 
   */
  async updateTradeStatus(tradeId: number, status: Status) {
    try {
      // Simply update the status of the trade
      await prisma.trade.update({
        where: { id: tradeId },
        data: { status }
      });

      console.log(`Updated trade ${tradeId} status to ${status}`);
    } catch (error) {
      console.error(`Failed to update trade ${tradeId} status:`, error);
      throw error;
    }
  }
};

