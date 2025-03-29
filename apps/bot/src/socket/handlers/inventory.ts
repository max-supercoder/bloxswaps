import {
  UserInventorySchema,
  BotInventorySchema,
} from '../../schemas/index.js';
import { inventoryService } from '../services/inventory.js';
import { sendMessage, wsManager } from '../utils/websocket.utils.js';

export const inventoryHandler = {
  /**
   * Set user inventory
   * @param botId Bot ID
   * @param data Inventory data
   */
  setUserInventory: async (botId: string, data: any) => {
    try {
      // Directly use Zod schema validation
      const validatedData = UserInventorySchema.parse(data);

      // Pass inventory data to update method
      const result = await inventoryService.updateUserInventory(validatedData.userId, validatedData.inventory);
      return { success: result.success, message: result.message };
    } catch (error: any) {
      console.error('Failed to process user inventory', { error });
      return { success: false, error: error.message };
    }
  },

  syncBotInventory: async (data: any) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Convert data to use inGameName directly, since inGameName is unique in ItemDetails
      const formattedInventory = Object.entries(validatedData.inventory).map(([inGameName, details]) => ({
        botId: validatedData.id,
        inGameName: inGameName, // Use inGameName instead of itemDetailsId
        quantity: details.quantity
      }));

      // Process each inventory item
      for (const item of formattedInventory) {
        await inventoryService.updateBotInventory(item, false); // Use new method that accepts inGameName
      }

      // Update total quantities once at the end
      await inventoryService.updateTotalQuantities();

      return { success: true };
    } catch (error: any) {
      console.error('Failed to sync bot inventory', { error });
      return { success: false, error: error.message };
    }
  },

  storeItemDetails: async (data: { items: Record<string, object> }) => {
    try {
      // Process items directly
      if (data.items) {
        await inventoryService.bulkUpsertItemDetails(data.items);
        return { success: true };
      } else {
        throw new Error('Invalid items format - no items provided');
      }
    } catch (error: any) {
      console.error('Failed to sync item details', { error, data });
      return { success: false, error: error.message };
    }
  },

  updateItemDetails: async () => {
    try {
      // Use the centralized method to find and send to an available bot
      const availableBot = await wsManager.getAvailableBot();

      if (availableBot) {

        sendMessage(availableBot.botId, 'get_item_details', {});

        return {
          success: true,
          message: `Found available bot`
        };
      } else {
        console.warn(`No active bot found for item details update`);
        return {
          success: false,
          message: `No active bot found for item details update`
        };
      }
    } catch (error: any) {
      console.error('Failed to update item details', { error });
      return { success: false, error: error.message };
    }
  },
  /**
   * Create inventory request for a user
   * @param userId User ID
   */

  inventoryRequest: async (userId: string) => {
    try {
      await inventoryService.createInventoryRequest(userId);
    } catch (error: any) {
      console.error('Failed to create inventory request', { error });
    }
  },

  // getUserInventory: async (userId: string) => {
  //   try {
  //     const inventory = await inventoryService.getUserInventory(userId);
  //     return inventory;
  //   } catch (error: any) {
  //     console.error('Failed to get user inventory', { error });
  //   }
  // },

  checkPendingInventoryRequest: async (botId: string, userId: string) => {
    try {
      const hasPendingRequest = await inventoryService.recentInventoryRequest(userId);

      return { hasPendingRequest: hasPendingRequest, userId: userId };
    } catch (error: any) {
      console.error('Failed to check pending inventory request', { error });
      return {
        hasPendingRequest: false,
        error: error.message
      };
    }
  }
};
