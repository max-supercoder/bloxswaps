import { Logger } from "@nestjs/common";
import {
  type InventorySyncContext,
  type TaskResult,
  TaskStatus,
} from "../../common/types/task.types";
import { sendDiscordNotification } from "../../common/utils/discord-notification";
import { BOT_INVENTORY_SYNC_MAX_RETRIES } from "../../constants/bot.constants";
import { INVENTORY_DIAGNOSTICS_WEBHOOK } from "../../constants/webhook.constants";
import type { BotDatabaseService } from "../bot/bot-database.service";
import type { InventoryService } from "../inventory/inventory.service";
import type { GameSessionManagerService } from "../websocket/game-session-manager.service";
import { BaseTask } from "./base.task";

/**
 * Bot Inventory Sync Task
 * Handles synchronizing bot inventory with the database on startup
 */
export class InventorySyncTask extends BaseTask<InventorySyncContext, boolean> {
  protected override readonly logger = new Logger(InventorySyncTask.name);

  private readonly botManagerDb: Pick<BotDatabaseService, "getBotById">;
  private readonly gameSessionManager: Pick<
    GameSessionManagerService,
    "getUserInventory"
  >;
  private readonly inventoryService: Pick<InventoryService, "syncBotInventory">;

  constructor(
    botId: string,
    botManagerDb: Pick<BotDatabaseService, "getBotById">,
    gameSessionManager: Pick<GameSessionManagerService, "getUserInventory">,
    inventoryService: Pick<InventoryService, "syncBotInventory">,
    retryCount = 0,
  ) {
    const context: InventorySyncContext = {
      taskId: `inventory-sync-${botId}`,
      createdAt: new Date(),
      status: TaskStatus.PENDING,
      botId,
      retryCount,
    };

    super(context);
    this.botManagerDb = botManagerDb;
    this.gameSessionManager = gameSessionManager;
    this.inventoryService = inventoryService;
  }

  protected async executeTask(): Promise<TaskResult<boolean>> {
    const { botId, retryCount } = this.context;
    let botName: string | undefined;

    try {
      this.logger.log(
        `Starting inventory sync for bot ${botId} (attempt ${retryCount + 1}/${BOT_INVENTORY_SYNC_MAX_RETRIES})`,
      );

      this.checkCancellation();

      const bot = await this.botManagerDb.getBotById(botId);

      if (!bot) {
        throw new Error(`Bot ${botId} not found in database`);
      }
      botName = bot.name;

      const inventoryResponse = await this.requestBotInventory(botId);

      this.checkCancellation();

      await this.inventoryService.syncBotInventory({
        id: botId,
        name: bot.name,
        items: inventoryResponse.items || [],
        game: "MM2",
      });

      this.logger.log(`Successfully synced inventory for bot ${botId}`);
      return this.createSuccessResult(true);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unknown error during inventory sync";

      if (errorMessage.includes("cancelled")) {
        return this.createFailureResult(errorMessage);
      }

      this.logger.error(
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

      return this.createFailureResult(errorMessage);
    }
  }

  private async requestBotInventory(botId: string): Promise<{
    items?: Array<{ quantity: number; type: string; inGameName: string }>;
  }> {
    try {
      this.logger.log(`Requesting fresh inventory from bot ${botId}...`);

      this.checkCancellation();

      const bot = await this.botManagerDb.getBotById(botId);

      if (!bot) {
        throw new Error(`Bot ${botId} not found in database`);
      }

      const inventoryResponse = await this.gameSessionManager.getUserInventory(
        botId,
        bot.name,
      );

      this.checkCancellation();

      const data = inventoryResponse.data;
      if (inventoryResponse.success && data?.items) {
        this.logger.log(
          `Successfully retrieved fresh inventory for bot ${botId}`,
        );
        return data;
      } else {
        throw new Error(
          `Bot ${botId} inventory request failed: ${
            inventoryResponse.error ||
            "unsuccessful response or missing inventory data"
          }`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Error requesting fresh inventory for bot ${botId}:`,
        error,
      );
      throw error;
    }
  }

  static createRetryTask(
    botId: string,
    currentRetryCount: number,
    botManagerDb: Pick<BotDatabaseService, "getBotById">,
    gameSessionManager: Pick<GameSessionManagerService, "getUserInventory">,
    inventoryService: Pick<InventoryService, "syncBotInventory">,
  ): InventorySyncTask | null {
    if (currentRetryCount >= BOT_INVENTORY_SYNC_MAX_RETRIES) return null;

    return new InventorySyncTask(
      botId,
      botManagerDb,
      gameSessionManager,
      inventoryService,
      currentRetryCount + 1,
    );
  }
}
