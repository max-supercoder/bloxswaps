import { Bot } from "@bloxswaps/database";
import {
  botManager,
  handleSuccessfulConnection,
} from "../../../../bot-management/core/bot.manager.js";
import { botConfig } from "../../../../config/index.js";
import { LOBBY_CLEANING_INTERVAL } from "../../../../constants/bot.constants.js";
import { robloxBlockQueueService } from "../../../../services/roblox-block-queue.service.js";
import { InventorySyncTask, TaskManager } from "../../../../tasks/index.js";
import { BotWebSocket } from "../../../../types/connection.types.js";
import { wsManager } from "../../classes/websocket-manager.js";
import { OnConnectMessage } from "../../schemas/index.js";
import { BaseEventHandler } from "../base-handler.js";

/**
 * Handles bot connection and authentication
 * Replaces the old 'set_bot' event with cleaner naming
 */
export class OnConnectHandler extends BaseEventHandler<OnConnectMessage> {
  readonly eventName = "on_connect";

  private lobbyCheckInterval: NodeJS.Timeout | undefined;

  private async lobbyCheck(botId: Bot["id"]) {
    try {
      const botState = this.gameSessionManager.getBotState(botId);
      if (botState?.currentTrade) return;

      const currentPlayers = await this.gameSessionManager.getAllLobbyPlayers(botId);

      const playersToSendTradeRequestsTo: typeof currentPlayers = [];

      for (const player of currentPlayers) {
        const robloxUsername = player.username;
        const robloxUserId = player.userId;

        if (robloxBlockQueueService.hasDelayedBlock(robloxUserId)) continue;
        const { recentRequestId } =
          await this.inventoryService.recentInventoryRequest(robloxUsername);

        const userTrade = await this.tradeService.getUserTrade(robloxUsername);

        if (!userTrade && !recentRequestId) {
          await robloxBlockQueueService.blockUser(robloxUserId, botId);
          continue;
        }

        if (recentRequestId) {
          await this.fetchAndUpdateUserInventory(botId, robloxUsername);
        }

        if (userTrade) playersToSendTradeRequestsTo.push(player);
      }

      const uniqueUsernames = Array.from(
        new Set(playersToSendTradeRequestsTo.map((player) => player.username)),
      );

      if (botState?.currentTrade) return;

      for (const username of uniqueUsernames) {
        try {
          await this.gameSessionManager.sendTradeRequest(botId, username);
          await new Promise((resolve) => setTimeout(resolve, 4000)); // give them a 4 second window to accecpt trade
          const newBotState = this.gameSessionManager.getBotState(botId);
          return; //return when there's a state meaning that there's trade started
        } catch (error) {
          this.log("warn", `Failed to send trade request`, { botId, username, error });
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  async handle(message: OnConnectMessage, ws: BotWebSocket): Promise<void> {
    try {
      const { id: botId, authToken } = message;

      this.log("info", `Bot connection attempt`, { botId, hasToken: !!authToken });

      // Validate auth token
      if (!this.isValidAuthToken(authToken)) {
        this.log("warn", `Invalid auth token for bot ${botId}`);
        ws.close(1008, "Invalid authentication token");
        return;
      }

      // Get bot manager and validate bot
      const bot = await botManager.db.getBotById(botId);

      if (!bot) {
        this.log("warn", `Bot not found in database`, { botId });
        ws.close(1008, "Bot not found");
        return;
      }

      // Set up WebSocket properties
      ws.id = botId;
      ws.isAuthenticated = true;

      // Register with WebSocket manager
      wsManager.addBot(botId, ws);
      // Handle successful connection
      handleSuccessfulConnection(botId, ws);

      // Create bot state in game session manager
      this.gameSessionManager.createBotState(botId);

      // Initialize bot state and notify Lua bot:
      // - autoAcceptEnabled is true by default
      // - no active trade yet, so shouldAcceptRequests will be true
      this.gameSessionManager.updateBotStateAndNotify(botId, {
        isConnected: true,
        isAuthenticated: true,
      });

      // Trigger inventory sync immediately upon successful authentication
      this.triggerInventorySync(botId);

      this.lobbyCheck(botId);
      if (!this.lobbyCheckInterval)
        this.lobbyCheckInterval = setInterval(
          () => this.lobbyCheck(botId),
          LOBBY_CLEANING_INTERVAL,
        );

      this.log("info", `Bot connected successfully`, {
        botId,
        botName: bot.name,
        isAuthenticated: true,
      });
    } catch (error) {
      this.log("error", `Error handling bot connection`, { error });
      ws.close(1011, "Internal server error");
    }
  }

  async validate(message: OnConnectMessage): Promise<boolean> {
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
