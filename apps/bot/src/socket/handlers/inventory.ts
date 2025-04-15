import {
  UserInventorySchema,
  BotInventorySchema,
} from '../../schemas/index.js';
import { inventoryService } from '../services/inventory.js';
import { sendMessage, wsManager } from '../utils/websocket.utils.js';
import { getAssetThumbnails } from '../../bot-management/socials.js';
import { ItemDetails } from '../../types/structure.types.js';


export const inventoryHandler = {
  /**
   * Set user inventory
   * @param botId Bot ID
   * @param data Inventory data
   */
  setUserInventory: async (data: any) => {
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

  /**
   * Sync bot inventory
   * @param data Bot inventory data
   */
  syncBotInventory: async (data: any) => {
    try {
      const validatedData = BotInventorySchema.parse(data);

      // Format the inventory items here in the handler
      const formattedInventory = Object.entries(validatedData.inventory).map(([inGameName, details]) => ({
        inGameName,
        quantity: details.quantity
      }));

      // Pass formatted items to service for syncing
      const result = await inventoryService.syncBotInventory(validatedData.id, formattedInventory);

      return {
        success: true,
        updated: result.updated,
        deleted: result.deleted
      };
    } catch (error: any) {
      console.error('Failed to sync bot inventory', { error });
      return { success: false, error: error.message };
    }
  },

  /**
   * Store item details
   * @param data Item details data
   */
  storeItemDetails: async (data: { items: Record<string, ItemDetails> }) => {
    try {
      if (!data.items) {
        throw new Error('Invalid items format - no items provided');
      }

      // Extract all assetIds for thumbnail fetching
      const assetIds: number[] = [];

      // Collect all asset IDs
      Object.entries(data.items).forEach(([itemName, item]) => {
        const assetId = Number(item.assetId);
        if (!isNaN(assetId) && assetId > 0) {
          assetIds.push(assetId);
        }
      });

      // Get thumbnails for all assets at once (using the improved function)
      const thumbnailResults = await getAssetThumbnails(assetIds);

      // Create a Map for efficient asset ID to thumbnail lookup
      const thumbnailMap = new Map<number, string>();

      // Map each assetId to its thumbnail  
      assetIds.forEach((assetId, index) => {
        thumbnailMap.set(assetId, thumbnailResults[index]);
      });

      // Prepare items with image URLs
      const updatedItems: Record<string, ItemDetails> = {};

      // Process each item using the asset ID for direct lookup
      Object.entries(data.items).forEach(([itemName, itemDetails]) => {
        const assetId = Number(itemDetails.assetId);

        // Get thumbnail directly using the asset ID
        const imageUrl = thumbnailMap.get(assetId) || "zz";
        // Add the item with its image URL
        updatedItems[itemName] = {
          ...itemDetails,
          image: imageUrl
        };
      });
      // Bulk upsert all items at once
      await inventoryService.bulkUpsertItemDetails(updatedItems);
      return { success: true };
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

  /**
   * Check if a user has a pending inventory request
   * @param userId User ID
   */
  checkPendingInventoryRequest: async (userId: string) => {
    try {
      const recentRequest = await inventoryService.recentInventoryRequest(userId);

      return { hasPendingRequest: recentRequest.hasPendingRequest, userId: userId };
    } catch (error: any) {
      console.error('Failed to check pending inventory request', { error });
      return {
        hasPendingRequest: false,
        error: error.message
      };
    }
  }
};
