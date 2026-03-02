import { botManager } from "../bot-management/core/bot.manager.js";
import { sendDiscordNotification } from "../bot-management/utils/notify.js";
import { inventoryService } from "../communication/services/index.js";
import { gameSessionManager } from "../communication/websocket/game-session-manager.js";
import type { BotActionResponse } from "../communication/websocket/types.js";
import { BOT_INVENTORY_SYNC_MAX_RETRIES } from "../constants/bot.constants.js";
import { INVENTORY_DIAGNOSTICS_WEBHOOK } from "../constants/webhook.constants.js";
import { type InventorySyncContext, type TaskResult, TaskStatus } from "../types/task.types.js";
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
    let botName: string | undefined;

    try {
      console.log(
        `Starting inventory sync for bot ${botId} (attempt ${retryCount + 1}/${BOT_INVENTORY_SYNC_MAX_RETRIES})`,
      );

      // Check for cancellation before making API call
      this.checkCancellation();

      // Get bot details first to get the bot name
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        throw new Error(`Bot ${botId} not found in database`);
      }
      botName = bot.name;

      // Request inventory from bot with timeout
      const inventoryResponse = await this.requestBotInventory(botId);

      // Check for cancellation before database operations
      this.checkCancellation();

      // Sync the inventory to database (same pattern as trade-completed.ts)
      await inventoryService.syncBotInventory({
        id: botId,
        name: bot.name,
        items: inventoryResponse.items || [],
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
      void sendDiscordNotification(
        `**[INVENTORY_SYNC] Sync failed**\n` +
          `botId: ${botId}\n` +
          `botName: ${botName || "unknown"}\n` +
          `attempt: ${retryCount + 1}/${BOT_INVENTORY_SYNC_MAX_RETRIES}\n` +
          `error: ${errorMessage}`,
        INVENTORY_DIAGNOSTICS_WEBHOOK,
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
  private async requestBotInventory(
    botId: string,
  ): Promise<NonNullable<BotActionResponse<"get_user_inventory">["data"]>> {
    try {
      console.log(`Requesting fresh inventory from bot ${botId}...`);

      // Check for cancellation before making the request
      this.checkCancellation();

      // Get bot details to get the bot name
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        throw new Error(`Bot ${botId} not found in database`);
      }

      // Use GameSessionManager.getUserInventory() like in trade-completed.ts
      // This gets the bot's own inventory by using the bot's name as the player name
      const inventoryResponse = await gameSessionManager.getUserInventory(botId, bot.name);

      // Check for cancellation after the request
      this.checkCancellation();

      const data = inventoryResponse.data;
      if (inventoryResponse.success && data?.items) {
        console.log(`Successfully retrieved fresh inventory for bot ${botId}`);
        return data;
      } else {
        throw new Error(
          `Bot ${botId} inventory request failed: ${
            inventoryResponse.error || "unsuccessful response or missing inventory data"
          }`,
        );
      }
    } catch (error) {
      console.error(`Error requesting fresh inventory for bot ${botId}:`, error);
      throw error;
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
