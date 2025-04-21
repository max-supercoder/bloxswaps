import { inventoryService } from '../services/inventory.js';
import { sendMessage, wsManager } from '../utils/websocket.utils.js';
import { getAssetThumbnails } from '../../bot-management/socials.js';
import { ItemDetails } from '@bloxswaps/database';

export const inventoryHandler = {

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
      Object.entries(data.items).forEach(([_, item]) => {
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
  // inventoryRequest: async (userId: string) => {
  //   try {
  //     await inventoryService.createInventoryRequest(userId);
  //   } catch (error: any) {
  //     console.error('Failed to create inventory request', { error });
  //   }
  // },

  // getUserInventory: async (userId: string) => {
  //   try {
  //     const inventory = await inventoryService.getUserInventory(userId);
  //     return inventory;
  //   } catch (error: any) {
  //     console.error('Failed to get user inventory', { error });
  //   }
  // },
};
