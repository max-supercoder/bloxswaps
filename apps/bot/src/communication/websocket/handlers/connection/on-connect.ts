import {
  botManager,
  handleSuccessfulConnection,
} from "../../../../bot-management/core/bot.manager.js";
import { botConfig } from "../../../../config/index.js";
import { InventorySyncTask, TaskManager } from "../../../../tasks/index.js";
import { wsManager } from "../../classes/websocket-manager.js";
import { OnConnectMessage } from "../../schemas/index.js";
import { BaseEventHandler, EventContext } from "../base-handler.js";

/**
 * Handles bot connection and authentication
 * Replaces the old 'set_bot' event with cleaner naming
 */
export class OnConnectHandler extends BaseEventHandler<OnConnectMessage> {
  readonly eventName = "on_connect";

  async handle(message: OnConnectMessage, context: EventContext): Promise<void> {
    try {
      const { id: botId, authToken } = message;

      this.log("info", `Bot connection attempt`, { botId, hasToken: !!authToken });

      // Validate auth token
      if (!this.isValidAuthToken(authToken)) {
        this.log("warn", `Invalid auth token for bot ${botId}`);
        context.ws.close(1008, "Invalid authentication token");
        return;
      }

      // Get bot manager and validate bot
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        this.log("warn", `Bot not found in database`, { botId });
        context.ws.close(1008, "Bot not found");
        return;
      }

      // Set up WebSocket properties
      context.ws.id = botId;
      context.ws.isAuthenticated = true;

      // Register with WebSocket manager
      wsManager.addBot(botId, context.ws);

      // Handle successful connection
      handleSuccessfulConnection(botId, context.ws);

      // Create bot state in game session manager
      context.gameSessionManager.createBotState(botId);

      // Initialize bot state and notify Lua bot:
      // - autoAcceptEnabled is true by default
      // - no active trade yet, so shouldAcceptRequests will be true
      context.gameSessionManager.updateBotStateAndNotify(botId, {
        isConnected: true,
        isAuthenticated: true,
      });

      // Trigger inventory sync immediately upon successful authentication
      this.triggerInventorySync(botId);

      this.log("info", `Bot connected successfully`, {
        botId,
        botName: bot.name,
        isAuthenticated: true,
      });
    } catch (error) {
      await this.handleError(error, context, "Failed to handle bot connection");
      context.ws.close(1011, "Internal server error");
    }
  }

  async validate(message: OnConnectMessage, _context: EventContext): Promise<boolean> {
    if (!message.id || !message.authToken) {
      this.log("warn", "Missing required fields in connection message", {
        hasId: !!message.id,
        hasToken: !!message.authToken,
      });
      return false;
    }

    return true;
  }

  private isValidAuthToken(token: string): boolean {
    return token === botConfig.botAuthToken;
  }

  /**
   * Trigger inventory sync for newly connected bot
   * Event-driven approach - no polling needed
   */
  private async triggerInventorySync(botId: string): Promise<void> {
    try {
      this.log("info", `Triggering inventory sync for newly connected bot`, { botId });

      const syncTask = new InventorySyncTask(botId);
      const taskManager = TaskManager.getInstance();

      // Execute in background - don't await to avoid blocking connection
      taskManager
        .executeTask(syncTask)
        .then((result) => {
          if (result) {
            this.log("info", `Inventory sync completed successfully`, { botId });
          } else {
            this.log("error", `Inventory sync failed`, { botId });

            // Attempt one retry
            const retryTask = InventorySyncTask.createRetryTask(botId, 0);
            if (retryTask) {
              this.log("info", `Retrying inventory sync`, { botId });
              taskManager.executeTask(retryTask);
            }
          }
        })
        .catch((error) => {
          this.log("error", `Inventory sync error`, { botId, error: error.message });
        });
    } catch (error) {
      this.log("error", `Failed to trigger inventory sync`, {
        botId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}
