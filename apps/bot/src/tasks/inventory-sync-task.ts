import { getBotManager } from "../bot-management/core/bot.manager.js";
import { inventoryService } from "../communication/services/index.js";
import { gameSessionManager } from "../communication/websocket/game-session-manager.js";
import { BOT_INVENTORY_SYNC_MAX_RETRIES } from "../constants/bot.constants.js";
import { InventorySyncContext, TaskResult, TaskStatus } from "../types/task.types.js";
import { BaseTask } from "./base-task.js";

/**
 * Bot Inventory Sync Task
 * Handles synchronizing bot inventory with the database on startup
 */
export class InventorySyncTask extends BaseTask<InventorySyncContext, boolean> {
  constructor(botId: string, retryCount = 0) {
    const context: InventorySyncContext = {
      taskId: `inventory-sync-${botId}`,
      createdAt: new Date(),
      status: TaskStatus.PENDING,
      botId,
      retryCount,
    };

    super(context);
  }

  protected async executeTask(): Promise<TaskResult<boolean>> {
    const { botId, retryCount } = this.context;

    try {
      console.log(
        `Starting inventory sync for bot ${botId} (attempt ${retryCount + 1}/${BOT_INVENTORY_SYNC_MAX_RETRIES})`,
      );

      // Check for cancellation before making API call
      this.checkCancellation();

      // Get bot details first to get the bot name
      const botManager = getBotManager();
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        throw new Error(`Bot ${botId} not found in database`);
      }

      // Request inventory from bot with timeout
      const inventoryResponse = await this.requestBotInventory(botId);

      if (!inventoryResponse) {
        throw new Error("Failed to get inventory response from bot");
      }

      // Check for cancellation before database operations
      this.checkCancellation();

      // Sync the inventory to database (same pattern as trade-completed.ts)
      await inventoryService.syncBotInventory({
        id: botId,
        name: bot.name,
        inventory: inventoryResponse,
        game: "MM2", // Add game parameter like in trade-completed.ts
      });

      console.log(`Successfully synced inventory for bot ${botId}`);
      return this.createSuccessResult(true);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error during inventory sync";

      // If this was a cancellation, don't retry
      if (errorMessage.includes("cancelled")) {
        return this.createFailureResult(errorMessage);
      }

      console.error(
        `Inventory sync failed for bot ${botId} (attempt ${retryCount + 1}):`,
        errorMessage,
      );

      // If we haven't exceeded max retries, we could create a new task for retry
      // But for now, just fail this attempt
      return this.createFailureResult(errorMessage);
    }
  }

  /**
   * Request fresh inventory from bot via GameSessionManager
   * Uses the same pattern as trade-completed.ts
   */
  private async requestBotInventory(botId: string): Promise<Record<string, number> | null> {
    try {
      console.log(`Requesting fresh inventory from bot ${botId}...`);

      // Check for cancellation before making the request
      this.checkCancellation();

      // Get bot details to get the bot name
      const botManager = getBotManager();
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        console.error(`Bot ${botId} not found in database`);
        return null;
      }

      // Use GameSessionManager.getUserInventory() like in trade-completed.ts
      // This gets the bot's own inventory by using the bot's name as the player name
      const inventoryResponse = await gameSessionManager.getUserInventory(botId, bot.name);

      // Check for cancellation after the request
      this.checkCancellation();

      if (inventoryResponse.success && inventoryResponse.data?.inventory) {
        console.log(`Successfully retrieved fresh inventory for bot ${botId}`);
        return inventoryResponse.data.inventory as Record<string, number>;
      } else {
        console.warn(
          `Bot ${botId} returned unsuccessful response or no inventory data:`,
          inventoryResponse,
        );

        // Fallback to database inventory if bot request fails
        console.log(`Falling back to database inventory for bot ${botId}`);
        const existingInventory = await inventoryService.getBotInventory(botId);

        if (existingInventory) {
          console.log(`Retrieved fallback inventory from database for bot ${botId}`);
          return existingInventory;
        }

        return null;
      }
    } catch (error) {
      console.error(`Error requesting fresh inventory for bot ${botId}:`, error);

      // If the request failed due to cancellation, don't fallback
      if (error instanceof Error && error.message.includes("cancelled")) {
        throw error;
      }

      try {
        // Fallback to database inventory if bot communication fails
        console.log(
          `Bot communication failed, falling back to database inventory for bot ${botId}`,
        );
        const existingInventory = await inventoryService.getBotInventory(botId);

        if (existingInventory) {
          console.log(`Retrieved fallback inventory from database for bot ${botId}`);
          return existingInventory;
        }

        return null;
      } catch (fallbackError) {
        console.error(
          `Both bot request and database fallback failed for bot ${botId}:`,
          fallbackError,
        );
        return null;
      }
    }
  }

  /**
   * Create a retry task if this task failed and we haven't exceeded max retries
   */
  static createRetryTask(botId: string, currentRetryCount: number): InventorySyncTask | null {
    if (currentRetryCount >= BOT_INVENTORY_SYNC_MAX_RETRIES) {
      return null;
    }

    return new InventorySyncTask(botId, currentRetryCount + 1);
  }
}
