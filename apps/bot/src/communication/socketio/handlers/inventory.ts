import { getBotManager } from "../../../bot-management/index.js";
import { automatedSync } from "../../services/automated-sync.js";
import { inventoryService } from "../../services/inventory.js";
import { quantityCalculator } from "../../services/quantity-calculator.js";
import { gameSessionManager } from "../../websocket/game-session-manager.js";
import { createBotActionRequest } from "../../websocket/utils/communication.js";
import { wsManager } from "../../websocket/utils/websocket.utils.js";

/**
 * Socket.IO Inventory Handlers for Admin Panel
 * Handles all inventory-related operations from the admin interface
 */
export const inventoryHandlers = {
  /**
   * Get bot inventory
   */
  getBotInventory: async (
    data: { botId: string },
    callback: (data: { success: boolean; data: any }) => void,
  ) => {
    try {
      console.log("Get bot inventory request received for bot:", data.botId);

      const result = await inventoryService.getBotInventory(data.botId);

      if (callback) {
        callback({
          success: true,
          data: result,
        });
      }
    } catch (error) {
      console.error("Error getting bot inventory:", error);
    }
  },

  /**
   * Sync bot inventory
   */
  syncBotInventory: async (
    data: { botId: string },
    callback: (data: { success: boolean; message: string }) => void,
  ) => {
    try {
      console.log("Sync bot inventory request received for bot:", data.botId);

      const botManager = getBotManager();
      const bot = await botManager.db.getBotById(data.botId);
      if (!bot) {
        if (callback) {
          callback({
            success: false,
            message: `Bot ${data.botId} not found`,
          });
        }
        return;
      }

      const invRequest = await gameSessionManager.getUserInventory(data.botId, bot.name);
      if (!invRequest.success) {
        if (callback) {
          callback({
            success: false,
            message: `Failed to get inventory for bot ${data.botId}`,
          });
        }
      }

      await inventoryService.syncBotInventory({
        id: data.botId,
        name: `Bot-${data.botId}`,
        items: invRequest.data?.items || [],
        game: "MM2",
      });

      if (callback) {
        callback({
          success: true,
          message: "Bot inventory synced successfully",
        });
      }
    } catch (error) {
      console.error("Error syncing bot inventory:", error);
    }
  },

  /**
   * Sync all bot inventories
   */
  syncAllBotInventories: async (
    callback: (data: { success: boolean; results: any[]; totalBots: number }) => void,
  ) => {
    try {
      console.log("Sync all bot inventories request received");

      // Get connected bots dynamically to avoid circular imports
      const connectedBots = wsManager.getAllConnections();
      const results = [];

      for (const [botId] of connectedBots) {
        try {
          const botManager = getBotManager();
          const bot = await botManager.db.getBotById(botId);
          if (!bot) {
            results.push({
              botId,
              success: false,
              error: `Bot ${botId} not found`,
            });
            continue;
          }

          const invRequest = await gameSessionManager.getUserInventory(botId, bot.name);
          if (!invRequest.success) {
            results.push({
              botId,
              success: false,
              error: `Failed to get inventory for bot ${botId}`,
            });
          }

          await inventoryService.syncBotInventory({
            id: botId,
            name: bot.name,
            items: invRequest.data?.items || [],
            game: "MM2",
          });
          results.push({
            botId,
            success: true,
            message: "Inventory synced successfully",
          });
        } catch (error) {
          results.push({
            botId,
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }

      if (callback) {
        callback({
          success: true,
          results,
          totalBots: connectedBots.size,
        });
      }
    } catch (error) {
      console.error("Error syncing all bot inventories:", error);
    }
  },

  /**
   * Sync available quantity for all items
   */
  syncAvailableQuantity: async (
    callback: (data: {
      success: boolean;
      message: string;
      corrections: number;
      itemsProcessed: number;
    }) => void,
  ) => {
    try {
      console.log("Sync available quantity request received");
      const result = await quantityCalculator.updateAllItemQuantities();

      if (result.success) {
        console.log(
          "Available quantity sync successful:",
          `${result.corrections} corrections made for ${result.itemsProcessed} items`,
        );
      } else {
        console.error("Available quantity sync failed:", result.error);
      }

      if (callback) {
        callback({
          success: result.success,
          message: result.success
            ? `${result.corrections} corrections made for ${result.itemsProcessed} items`
            : result.error || "Unknown error",
          corrections: result.corrections,
          itemsProcessed: result.itemsProcessed,
        });
      }
    } catch (error) {
      console.error("Error syncing available quantity:", error);
    }
  },

  /**
   * Get user inventory
   */
  getUserInventory: async (
    data: { userId: string },
    callback: (data: { success: boolean; data: any }) => void,
  ) => {
    try {
      console.log("Get user inventory request received for user:", data.userId);

      const result = await inventoryService.getUserInventory(data.userId);

      if (callback) {
        callback({
          success: true,
          data: result,
        });
      }
    } catch (error) {
      console.error("Error getting user inventory:", error);
    }
  },

  /**
   * Get automated sync status
   */
  getAutomatedSyncStatus: async (callback: (data: { success: boolean; data: any }) => void) => {
    try {
      const status = automatedSync.getStatus();

      if (callback) {
        callback({
          success: true,
          data: status,
        });
      }
    } catch (error) {
      console.error("Error getting automated sync status:", error);
    }
  },

  /**
   * Toggle automated sync
   */
  toggleAutomatedSync: async (
    data: { enabled: boolean },
    callback: (data: { success: boolean; enabled: boolean; message: string }) => void,
  ) => {
    try {
      console.log("Toggle automated sync request received:", data.enabled);

      if (data.enabled) {
        automatedSync.start();
      } else {
        automatedSync.stop();
      }

      if (callback) {
        callback({
          success: true,
          enabled: data.enabled,
          message: `Automated sync ${data.enabled ? "started" : "stopped"}`,
        });
      }
    } catch (error) {
      console.error("Error toggling automated sync:", error);
    }
  },

  /**
   * Trigger item details sync from a bot
   */
  triggerItemDetailsSync: async (
    data: { botId?: string } | undefined,
    callback: (data: { success: boolean; data?: any; error?: string }) => void,
  ) => {
    try {
      // Resolve bot
      let targetBotId = data?.botId;
      if (!targetBotId) {
        const available = await wsManager.getAvailableBot();
        if (!available) {
          return callback({ success: false, error: "No connected bots available" });
        }
        targetBotId = available.botId;
      }

      const request = createBotActionRequest("update_item_details");
      request.botId = targetBotId;

      const response = await wsManager.sendMessage(targetBotId, request, {
        messageId: request.messageId,
        timeoutMs: 15000,
      });

      callback({ success: true, data: response });
    } catch (error) {
      console.error("Error triggering item details sync:", error);
      callback({ success: false, error: error instanceof Error ? error.message : "Unknown error" });
    }
  },
};
