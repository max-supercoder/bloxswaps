import { 
  UserInventorySchema, 
  CategoryInventoryMapSchema, 
  BotInventorySchema,
  ItemDetailsArraySchema 
} from '../../schemas/index.js';
import redisClient from '../../db/redis.js';
import { inventoryService } from '../services/inventory.js';
import { manager } from '../../server.js';
import { sendResponse } from '../utils/websocket.utils.js';
import { BotWebSocket } from '../../types/connection.types.js';
import { BotManager } from '../../bot-management/bot.manager.js';

export const inventoryHandler = {
  setUserInventory: async (ws: BotWebSocket, data: any) => {
    try {
      // Ignore inventory updates from the bot itself
      if (data.userId === ws.id) {
        return;
      }

      // Normalize the inventory data structure before validation
      // This ensures we always have objects for categories, not arrays
      const normalizedData = {
        ...data,
        inventory: {
          Weapons: ensureCategoryIsObject(data.inventory?.Weapons),
          Pets: ensureCategoryIsObject(data.inventory?.Pets)
        }
      };

      // Now validate with schema after normalization
      const validatedData = UserInventorySchema.parse(normalizedData);
      const { userId, inventory } = validatedData;

      await redisClient.set(`inventory:${userId}`, JSON.stringify(inventory));
    } catch (error) {
      console.error('Failed to update inventory', { error });
    }
  },


  getUserInventory: async (userId: string) => {
    try {
      const inventory = await redisClient.get(`inventory:${userId}`);
      
      return inventory;
    } catch (error) {
      console.error('Failed to get inventory', { error });
    }
  },

  syncBotInventory: async (data: any) => {
    try {
      const validatedData = BotInventorySchema.parse(data);
      
      // Always update total quantities
      await inventoryService.updateBotInventory([validatedData], true);
      
      manager.io.emit('item_details_updated_result', { success: true });
    } catch (error) {
      console.error('Failed to sync bot inventory', { error });
    }
  },  

  storeItemDetails: async (data: any) => {
    try {
      // Directly use Zod schema validation
      const validatedData = ItemDetailsArraySchema.parse(data.items);
      
      // Always update total quantities
      await inventoryService.bulkUpsertItemDetails(validatedData, false); // Don't update total quantities
      manager.io.emit('item_details_updated', { success: true });
    } catch (error) {
      console.error('Failed to sync item details', { error });
    }
  },

  updateItemDetails: async () => {
    try {
      // Get all bots from the database
      const activeBots = manager.getActiveBots();

      const mm2Bots = await BotManager.dbService.getMM2Bots();
      
      const mm2BotIds = mm2Bots.map(bot => bot.id);      
      // Send to first available MM2 bot
      const mm2Bot = Array.from(activeBots.values()).find(botWs => mm2BotIds.includes(botWs.id));
      if (mm2Bot) {
        sendResponse(mm2Bot, 'item_details_update', {});
      }
    } catch (error) {
      console.error('Failed to update item details', { error });
    }
  },
};

// Helper function to ensure category is an object mapping names to quantities
function ensureCategoryIsObject(category: any): Record<string, number> {
  // If it's already an object (not array), return it or an empty object
  if (!Array.isArray(category)) {
    return category || {};
  }
  
  // If it's an array, convert it to the expected object format
  const result: Record<string, number> = {};
  
  // Try to convert from array format if possible
  if (Array.isArray(category)) {
    category.forEach(item => {
      if (item && typeof item.inGameName === 'string' && typeof item.quantity === 'number') {
        result[item.inGameName] = item.quantity;
      }
    });
  }
  
  return result;
}
