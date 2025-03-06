import { prisma } from '../../db/prisma.js';
import { 
  TradeRequest, 
  TradeItems, 
  TradeResponse,
  CategoryInventoryMap 
} from '../../types/structure.types.js';
import { TradeType, TradeStatus, ItemCategory } from '@prisma/client';
import { Prisma } from '@prisma/client';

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
      // Create separate empty category maps for GIVE and RECEIVE
      return {
        [TradeType.GIVE]: this.createEmptyItemsByCategory(),
        [TradeType.RECEIVE]: this.createEmptyItemsByCategory()
      };
    },

    createTradeItems(
      items: Record<string, number> | undefined,
      category: ItemCategory,
      tradeType: TradeType
    ): Prisma.TradeItemsCreateWithoutTradeInput[] {
      if (!items) return [];
      return Object.entries(items).map(([inGameName, quantity]) => ({
        ...{ inGameName, displayName: inGameName, quantity, category, tradeType, assetId: inGameName }
      }));
    }
  },

  /**
   * Add a new trade to the queue
   */
  async addToQueue(request: TradeRequest) {
    try {
      return await prisma.$transaction(async (tx) => {
        const { userDetails, giveItems, receiveItems } = request;
        
        const trade = await tx.tradeQueue.create({
          data: {
            userId: userDetails.userId,
            userName: userDetails.userName,
            items: {
              create: [
                ...Object.entries(giveItems)
                  .flatMap(([category, items]) => 
                    this.utils.createTradeItems(items, category as ItemCategory, TradeType.GIVE)
                  ),
                ...Object.entries(receiveItems)
                  .flatMap(([category, items]) => 
                    this.utils.createTradeItems(items, category as ItemCategory, TradeType.RECEIVE)
                  )
              ].filter(item => item.quantity > 0)
            }
          },
          include: {
            items: true
          }
        });
        
        console.info(`Created new trade for user ${userDetails.userId}`);
        return trade;
      });
    } catch (error) {
      console.error('Failed to add trade to queue:', error);
      throw error;
    }
  },

  /**
   * Get trade details for a specific user
   */
  async getUserTrade(userId: string): Promise<TradeResponse | null> {
    try {
      const trade = await prisma.tradeQueue.findFirst({
        where: { userId },
        include: { items: true }
      });

      if (!trade) {
        console.debug(`No active trade found for user ${userId}`);
        return null;
      }

      return {
        tradeId: trade.tradeId,
        position: trade.position,
        userId: trade.userId,
        userName: trade.userName,
        items: this.formatTradeItems(trade.items)
      };
    } catch (error) {
      console.error(`Failed to get trade for user ${userId}:`, error);
      throw error;
    }
  },

  /**
   * Format raw trade items into categorized structure
   * Simplifies the raw database items into a structured format
   */
  formatTradeItems(items: any[]): TradeItems {
    const result = this.utils.createEmptyTradeItems();

    // Group items by trade type and category
    items.forEach(item => {
      // Make sure we're only adding each item to its correct trade type
      if (
        'tradeType' in item && 
        'category' in item && 
        'inGameName' in item && 
        'quantity' in item
      ) {
        const tradeType = item.tradeType as TradeType;
        const category = item.category as ItemCategory;
        result[tradeType][category][item.inGameName] = item.quantity;
      }
    });

    return result;
  },

  /**
   * Check if a bot has all the required items for a trade
   * @param botId The ID of the bot to check
   * @param items The items required for the trade
   * @returns True if the bot has all required items, false otherwise
   */
  async botHasRequiredItems(botId: string, items: any[]): Promise<boolean> {
    try {
      // Filter for only GIVE items (items the bot needs to have)
      const requiredItems = items.filter(item => item.tradeType === TradeType.GIVE);
      
      if (requiredItems.length === 0) {
        return true; // No items required
      }

      // Get the bot's inventory
      const botInventory = await prisma.botInventory.findMany({
        where: { botId },
        include: { item: true }
      });

      // Create a map of the bot's inventory for easy lookup
      const inventoryMap = new Map();
      botInventory.forEach(inv => {
        if (inv.item && inv.item.inGameName) {
          inventoryMap.set(inv.item.inGameName, inv.quantity);
        }
      });

      // Check if the bot has all required items in sufficient quantities
      for (const item of requiredItems) {
        if (!item.inGameName) {
          console.warn(`Item missing inGameName property: ${JSON.stringify(item)}`);
          continue;
        }
        
        const botQuantity = inventoryMap.get(item.inGameName) || 0;
        if (botQuantity < item.quantity) {
          console.log(`Bot ${botId} does not have enough ${item.inGameName}: has ${botQuantity}, needs ${item.quantity}`);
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
   * Get the next trade in queue by position
   * @param botId The ID of the bot requesting the trade
   */
  async getNextTrade(botId?: string): Promise<TradeResponse | null> {
    try {
      // Get all trades in the queue ordered by position
      const trades = await prisma.tradeQueue.findMany({
        orderBy: { position: 'asc' },
        include: { items: true }
      });

      if (!trades || trades.length === 0) {
        return null;
      }

      // If no botId provided, just return the first trade
      if (!botId) {
        const firstTrade = trades[0];
        return {
          tradeId: firstTrade.tradeId,
          position: firstTrade.position,
          userId: firstTrade.userId,
          userName: firstTrade.userName,
          items: this.formatTradeItems(firstTrade.items)
        };
      }

      // Find the first trade that the bot can fulfill
      for (const trade of trades) {
        const canFulfill = await this.botHasRequiredItems(botId, trade.items);
        
        if (canFulfill) {
          console.log(`Bot ${botId} can fulfill trade ${trade.tradeId}`);
          return {
            tradeId: trade.tradeId,
            position: trade.position,
            userId: trade.userId,
            userName: trade.userName,
            items: this.formatTradeItems(trade.items)
          };
        } else {
          console.log(`Bot ${botId} cannot fulfill trade ${trade.tradeId}, checking next trade`);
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

  /**
   * Update trade status by moving it to history and removing from queue
   */
  async updateTradeStatus(tradeId: string, status: TradeStatus, reason?: string) {
    try {
      return await prisma.$transaction(async (tx) => {
        const trade = await tx.tradeQueue.findUnique({
          where: { tradeId },
          include: { items: true }
        });

        if (!trade) {
          console.error(`Trade not found: ${tradeId}`);
          throw new Error('Trade not found');
        }

        // Create history record
        await tx.tradeHistory.create({
          data: {
            tradeId: trade.tradeId,
            userId: trade.userId,
            userName: trade.userName,
            status,
            reason,
            items: {
              createMany: {
                data: trade.items.map(item => ({
                  tradeType: item.tradeType,
                  inGameName: item.inGameName,
                  displayName: item.displayName,
                  quantity: item.quantity,
                  category: item.category,
                  assetId: item.assetId,
                  status
                }))
              }
            }
          }
        });

        // Remove from queue
        await tx.tradeQueue.delete({
          where: { tradeId }
        });

        return { success: true };
      });
    } catch (error) {
      console.error(`Failed to complete trade ${tradeId}:`, error);
      throw error;
    }
  }
};
