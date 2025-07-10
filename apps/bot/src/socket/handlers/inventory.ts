import { automatedSync } from '../services/automated-sync.js';
import { inventoryService } from '../services/inventory.js';
import { quantityCalculator } from '../services/quantity-calculator.js';
import { sendMessage, wsManager } from '../utils/websocket.utils.js';

export const inventoryHandler = {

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
   * Sync available quantity - ensures database availableQuantity matches real available quantity
   */
  syncAvailableQuantity: async () => {
    try {
      console.log('Sync available quantity request received');
      const result = await inventoryService.syncAvailableQuantity();
      
      if (result.success) {
        console.log('Available quantity sync successful:', result.message);
      } else {
        console.error('Available quantity sync failed:', result.error);
      }
      
      return result;
    } catch (error: any) {
      console.error('Failed to sync available quantities', { error });
      return { 
        success: false, 
        error: error.message,
        correctionsCount: 0,
        corrections: []
      };
    }
  },

  /**
   * Run full quantity recalculation using the new quantity calculator
   */
  recalculateAllQuantities: async () => {
    try {
      console.log('Full quantity recalculation request received');
      const result = await quantityCalculator.updateAllItemQuantities();
      
      if (result.success) {
        console.log('Full quantity recalculation successful:', `${result.itemsProcessed} items processed`);
      } else {
        console.error('Full quantity recalculation failed:', result.error);
      }
      
      return result;
    } catch (error: any) {
      console.error('Failed to recalculate quantities', { error });
      return { 
        success: false, 
        error: error.message,
        itemsProcessed: 0,
        corrections: 0
      };
    }
  },

  /**
   * Get quantity discrepancies for monitoring
   */
  getQuantityDiscrepancies: async () => {
    try {
      console.log('Quantity discrepancy check request received');
      const discrepancies = await quantityCalculator.getQuantityDiscrepancies();
      
      console.log(`Found ${discrepancies.length} quantity discrepancies`);
      
      return {
        success: true,
        discrepanciesCount: discrepancies.length,
        discrepancies
      };
    } catch (error: any) {
      console.error('Failed to check quantity discrepancies', { error });
      return { 
        success: false, 
        error: error.message,
        discrepanciesCount: 0,
        discrepancies: []
      };
    }
  },

  /**
   * Get automated sync status
   */
  getAutomatedSyncStatus: async () => {
    try {
      const status = automatedSync.getStatus();
      console.log('Automated sync status requested:', status);
      return {
        success: true,
        ...status
      };
    } catch (error: any) {
      console.error('Failed to get automated sync status', { error });
      return { 
        success: false, 
        error: error.message
      };
    }
  },

  // /**
  //  * Create inventory request for a user
  //  * @param userId User ID
  //  */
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
