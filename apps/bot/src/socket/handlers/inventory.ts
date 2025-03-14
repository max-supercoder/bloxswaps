import {
  UserInventorySchema,
  BotInventorySchema,
  ItemDetailsArraySchema
} from '../../schemas/index.js';
import { inventoryService } from '../services/inventory.js';
import { manager } from '../../server.js';
import { wsManager, sendMessage } from '../utils/websocket.utils.js';


export const inventoryHandler = {
  getUserInventory: async (userId: string, game: string) => {
    try {
      // Use the centralized method to find and send to an available bot
      const availableBot = await wsManager.getAvailableBot(game);

      if (availableBot) {
        sendMessage(availableBot.botId, 'get_user_inventory', { userId });
      } else {
        console.warn(`No active ${game} bot found for inventory request`);
      }
    } catch (error) {
      console.error('Failed to get user inventory', { error });
    }
  },

  setUserInventory: async (data: any) => {
    try {
      // Validate the user inventory data - now expecting an array format
      const validatedData = UserInventorySchema.parse(data);
      await inventoryService.setUserInventory(validatedData.userId, validatedData.inventory);

      console.log(`Received and forwarded inventory for user ${validatedData.userId}`);
    } catch (error) {
      console.error('Failed to process user inventory', { error });
    }
  },

  syncBotInventory: async (data: any) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Always update total quantities
      await inventoryService.updateBotInventory([validatedData], true);
      manager.io.emit('bot_inventory_updated', { success: true });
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

  updateItemDetails: async (game: string) => {
    try {
      // Use the centralized method to find and send to an available bot
      const availableBot = await wsManager.getAvailableBot(game);

      if (availableBot) {
        sendMessage(availableBot.botId, 'item_details_update', {});
      } else {
        console.warn(`No active ${game} bot found for item details update`);
      }
    } catch (error) {
      console.error('Failed to update item details', { error });
    }
  },

  getImportRequest: async (data: any) => {
    try {
      const validatedData = ImportRequestSchema.parse(data);
    }
  }
};

// Helper function is no longer needed since we're using array format directly
