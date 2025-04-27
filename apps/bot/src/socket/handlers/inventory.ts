import { inventoryService } from '../services/inventory.js';
//import { sendMessage, wsManager } from '../utils/websocket.utils.js';
import { prisma } from '@bloxswaps/database';



export const inventoryHandler = {


  // updateItemDetails: async () => {
  //   try {
  //     // Use the centralized method to find and send to an available bot
  //     const availableBot = await wsManager.getAvailableBot();

  //     if (availableBot) {

  //       sendMessage(availableBot.botId, 'get_item_details', {});

  //       return {
  //         success: true,
  //         message: `Found available bot`
  //       };
  //     } else {
  //       console.warn(`No active bot found for item details update`);
  //       return {
  //         success: false,
  //         message: `No active bot found for item details update`
  //       };
  //     }
  //   } catch (error: any) {
  //     console.error('Failed to update item details', { error });
  //     return { success: false, error: error.message };
  //   }
  // },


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
