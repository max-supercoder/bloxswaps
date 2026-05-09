import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { AutomatedSyncService } from "../../inventory/automated-sync.service";
import { InventoryService } from "../../inventory/inventory.service";
import { QuantityCalculatorService } from "../../inventory/quantity-calculator.service";
import { GameSessionManagerService } from "../../websocket/game-session-manager.service";
import { createBotActionRequest } from "../../websocket/utils/communication";
import { WebSocketManagerService } from "../../websocket/websocket-manager.service";

interface BotIdData {
  botId: string;
}

interface UserIdData {
  userId: string;
}

interface ToggleSyncData {
  enabled: boolean;
}

interface TriggerItemDetailsSyncData {
  botId?: string;
}

interface SuccessDataResponse {
  success: boolean;
  data: unknown;
}

interface SuccessMessageResponse {
  success: boolean;
  message: string;
}

interface SyncAllResponse {
  success: boolean;
  results: Array<{
    botId: string;
    success: boolean;
    message?: string;
    error?: string;
  }>;
  totalBots: number;
}

interface SyncQuantityResponse {
  success: boolean;
  message: string;
  itemsProcessed: number;
}

interface ToggleSyncResponse {
  success: boolean;
  enabled: boolean;
  message: string;
}

interface TriggerItemDetailsSyncResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

/**
 * Socket.IO Inventory Handlers for Admin Panel
 * Handles all inventory-related operations from the admin interface
 */
@Injectable()
export class InventorySocketIoHandler {
  private readonly logger = new Logger(InventorySocketIoHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly quantityCalculator: QuantityCalculatorService,
    private readonly automatedSync: AutomatedSyncService,
    private readonly wsManager: WebSocketManagerService,
    private readonly gameSessionManager: GameSessionManagerService,
  ) {}

  /**
   * Get bot inventory
   */
  getBotInventory = async (
    data: BotIdData,
    callback: (data: SuccessDataResponse) => void,
  ): Promise<void> => {
    try {
      this.logger.log(
        `Get bot inventory request received for bot: ${data.botId}`,
      );

      const result = await this.inventoryService.getBotInventory(data.botId);

      if (callback) {
        callback({
          success: true,
          data: result,
        });
      }
    } catch (error) {
      this.logger.error("Error getting bot inventory:", error);
      if (callback) {
        callback({
          success: false,
          data: null,
        });
      }
    }
  };

  /**
   * Sync bot inventory
   */
  syncBotInventory = async (
    data: BotIdData,
    callback: (data: SuccessMessageResponse) => void,
  ): Promise<void> => {
    try {
      this.logger.log(
        `Sync bot inventory request received for bot: ${data.botId}`,
      );

      const bot = await this.prisma.bot.findUnique({
        where: { id: data.botId },
      });
      if (!bot) {
        if (callback) {
          callback({
            success: false,
            message: `Bot ${data.botId} not found`,
          });
        }
        return;
      }

      const invRequest = await this.gameSessionManager.getUserInventory(
        data.botId,
        bot.name,
      );
      if (!invRequest.success) {
        if (callback) {
          callback({
            success: false,
            message: `Failed to get inventory for bot ${data.botId}`,
          });
        }
        return;
      }

      await this.inventoryService.syncBotInventory({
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
      this.logger.error("Error syncing bot inventory:", error);
      if (callback) {
        callback({
          success: false,
          message: `Error syncing bot inventory: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  /**
   * Sync all bot inventories
   */
  syncAllBotInventories = async (
    callback: (data: SyncAllResponse) => void,
  ): Promise<void> => {
    try {
      this.logger.log("Sync all bot inventories request received");

      // Get connected bots dynamically
      const connectedBots = this.wsManager.getAllConnections();
      const results: SyncAllResponse["results"] = [];

      for (const [botId] of connectedBots) {
        try {
          const bot = await this.prisma.bot.findUnique({
            where: { id: botId },
          });
          if (!bot) {
            results.push({
              botId,
              success: false,
              error: `Bot ${botId} not found`,
            });
            continue;
          }

          const invRequest = await this.gameSessionManager.getUserInventory(
            botId,
            bot.name,
          );
          if (!invRequest.success) {
            results.push({
              botId,
              success: false,
              error: `Failed to get inventory for bot ${botId}`,
            });
            continue;
          }

          await this.inventoryService.syncBotInventory({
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
      this.logger.error("Error syncing all bot inventories:", error);
      if (callback) {
        callback({
          success: false,
          results: [],
          totalBots: 0,
        });
      }
    }
  };

  /**
   * Sync available quantity for all items
   */
  syncAvailableQuantity = async (
    callback: (data: SyncQuantityResponse) => void,
  ): Promise<void> => {
    try {
      this.logger.log("Sync available quantity request received");
      const result = await this.quantityCalculator.updateAllItemQuantities();

      if (result.success) {
        this.logger.log(
          `Available quantity sync successful: ${result.itemsProcessed} items processed`,
        );
      } else {
        this.logger.error(`Available quantity sync failed: ${result.error}`);
      }

      if (callback) {
        callback({
          success: result.success,
          message: result.success
            ? `${result.itemsProcessed} items processed`
            : result.error || "Unknown error",
          itemsProcessed: result.itemsProcessed,
        });
      }
    } catch (error) {
      this.logger.error("Error syncing available quantity:", error);
      if (callback) {
        callback({
          success: false,
          message: error instanceof Error ? error.message : "Unknown error",
          itemsProcessed: 0,
        });
      }
    }
  };

  /**
   * Get user inventory
   */
  getUserInventory = async (
    data: UserIdData,
    callback: (data: SuccessDataResponse) => void,
  ): Promise<void> => {
    try {
      this.logger.log(
        `Get user inventory request received for user: ${data.userId}`,
      );

      const result = await this.inventoryService.getUserInventory(data.userId);

      if (callback) {
        callback({
          success: true,
          data: result,
        });
      }
    } catch (error) {
      this.logger.error("Error getting user inventory:", error);
      if (callback) {
        callback({
          success: false,
          data: null,
        });
      }
    }
  };

  /**
   * Get automated sync status
   */
  getAutomatedSyncStatus = async (
    callback: (data: SuccessDataResponse) => void,
  ): Promise<void> => {
    try {
      const status = this.automatedSync.getStatus();

      if (callback) {
        callback({
          success: true,
          data: status,
        });
      }
    } catch (error) {
      this.logger.error("Error getting automated sync status:", error);
      if (callback) {
        callback({
          success: false,
          data: null,
        });
      }
    }
  };

  /**
   * Toggle automated sync
   */
  toggleAutomatedSync = async (
    data: ToggleSyncData,
    callback: (data: ToggleSyncResponse) => void,
  ): Promise<void> => {
    try {
      this.logger.log(
        `Toggle automated sync request received: ${data.enabled}`,
      );

      if (data.enabled) {
        this.automatedSync.start();
      } else {
        this.automatedSync.stop();
      }

      if (callback) {
        callback({
          success: true,
          enabled: data.enabled,
          message: `Automated sync ${data.enabled ? "started" : "stopped"}`,
        });
      }
    } catch (error) {
      this.logger.error("Error toggling automated sync:", error);
      if (callback) {
        callback({
          success: false,
          enabled: data.enabled,
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  };

  /**
   * Trigger item details sync from a bot
   */
  triggerItemDetailsSync = async (
    data: TriggerItemDetailsSyncData | undefined,
    callback: (data: TriggerItemDetailsSyncResponse) => void,
  ): Promise<void> => {
    try {
      // Resolve bot
      let targetBotId = data?.botId;
      if (!targetBotId) {
        const available = await this.wsManager.getAvailableBot();
        if (!available) {
          if (callback)
            callback({ success: false, error: "No connected bots available" });
          return;
        }
        targetBotId = available.botId;
      }

      const request = createBotActionRequest(
        "update_item_details",
        targetBotId,
      );

      const response = await this.wsManager.sendMessage(
        targetBotId,
        request as unknown as Record<string, unknown>,
        {
          messageId: request.messageId,
          timeoutMs: 15000,
        },
      );

      if (callback) callback({ success: true, data: response });
    } catch (error) {
      this.logger.error("Error triggering item details sync:", error);
      if (callback)
        callback({
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
    }
  };
}
