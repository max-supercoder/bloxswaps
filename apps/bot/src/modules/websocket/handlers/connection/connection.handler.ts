import type { Bot } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { BotWebSocket } from "../../../../common/types/connection.types";
import { LOBBY_CLEANING_INTERVAL } from "../../../../constants/bot.constants";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import { InventorySyncTask } from "../../../task/inventory-sync.task";
import { TaskManagerService } from "../../../task/task-manager.service";
import type { OnConnectMessage } from "../../schemas";
import { checkImpersonation } from "../../utils/impersonation-detection";
import { WebSocketManagerService } from "../../websocket-manager.service";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

/**
 * Handles bot connection and authentication
 * Replaces the old 'set_bot' event with cleaner naming
 */
@Injectable()
export class ConnectionHandler extends BaseEventHandler<OnConnectMessage> {
  readonly eventName = "on_connect";

  private lobbyCheckInterval: NodeJS.Timeout | undefined;

  constructor(
    ctx: HandlerContext,
    private readonly wsManager: WebSocketManagerService,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly taskManagerService: TaskManagerService,
    private readonly configService: ConfigService,
  ) {
    super(ctx);
  }

  private async lobbyCheck(botId: Bot["id"]) {
    try {
      const botState = this.ctx.gameSessionManager.getBotState(botId);
      if (botState?.currentTrade) return;

      const currentPlayers =
        await this.ctx.gameSessionManager.getAllLobbyPlayers(botId);

      const playersToSendTradeRequestsTo: typeof currentPlayers = [];

      for (const player of currentPlayers) {
        const robloxUsername = player.username;
        const robloxUserId = player.userId;

        if (this.robloxBlockQueueService.hasDelayedBlock(robloxUserId))
          continue;

        const isBot = await this.ctx.botService.database.getBotById(
          robloxUserId.toString(),
        );
        const usernameCheck = checkImpersonation(robloxUsername);
        const displayNameCheck = checkImpersonation(player.displayName);
        const isLikelyImpersonator =
          usernameCheck.isImpersonator || displayNameCheck.isImpersonator;

        if (!isBot && isLikelyImpersonator) {
          const match = usernameCheck.isImpersonator
            ? usernameCheck
            : displayNameCheck;
          const method = match.isCloseToBotName
            ? match.hasCore && match.hasSwap
              ? "pattern+editdist"
              : "editdist"
            : "pattern";
          const bot = await this.ctx.botService.database.getBotById(botId);
          void this.ctx.notificationService.sendDiscordNotification(
            `**Impersonator Detected**\n` +
              `**Username:** ${robloxUsername}\n` +
              `**Display Name:** ${player.displayName}\n` +
              `**Player ID:** ${robloxUserId}\n` +
              `**Bot:** ${bot?.name ?? botId}\n` +
              `**Detection:** ${method}\n` +
              `**Source:** lobby_check`,
            IMPERSONATION_ALERTS_WEBHOOK,
          );
          if (match.isCloseToBotName) {
            await this.robloxBlockQueueService.blockUserImmediately(
              robloxUserId,
              botId,
            );
            continue;
          }
        }

        const [userTrade, recentRequestId] = await Promise.all([
          this.ctx.tradeService.getUserTrade(robloxUsername),
          this.ctx.inventoryService
            .recentInventoryRequest(robloxUsername)
            .then((r) => r.recentRequestId),
        ]);

        if (!userTrade && !recentRequestId) {
          await this.robloxBlockQueueService.blockUser(robloxUserId, botId);
          continue;
        }

        if (recentRequestId) {
          this.fetchAndUpdateUserInventory(botId, robloxUsername);
        }

        if (userTrade) playersToSendTradeRequestsTo.push(player);
      }

      const uniqueUsernames = Array.from(
        new Set(playersToSendTradeRequestsTo.map((player) => player.username)),
      );

      for (const username of uniqueUsernames) {
        try {
          const botState = this.ctx.gameSessionManager.getBotState(botId);
          if (botState?.currentTrade) break;
          await this.ctx.gameSessionManager.sendTradeRequest(botId, username);
          await new Promise((resolve) => setTimeout(resolve, 4000)); // give them a 4 second window to accept trade
        } catch (error) {
          this.log("info", "Failed to send trade request", {
            botId,
            username,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    } catch (e) {
      this.logger.error("Lobby check error", e);
    }
  }

  async handle(message: OnConnectMessage, ws: BotWebSocket): Promise<void> {
    try {
      const { id: botId, authToken } = message;

      this.log("info", "Bot connection attempt", {
        botId,
        hasToken: !!authToken,
      });

      // Validate auth token
      if (!this.isValidAuthToken(authToken)) {
        this.log("info", `Invalid auth token for bot ${botId}`);
        ws.close(1008, "Invalid authentication token");
        return;
      }

      // Get bot manager and validate bot
      const bot = await this.ctx.botService.database.getBotById(botId);

      if (!bot) {
        this.log("info", "Bot not found in database", { botId });
        ws.close(1008, "Bot not found");
        return;
      }

      // Set up WebSocket properties
      ws.id = botId;
      ws.isAuthenticated = true;

      // Register with WebSocket manager
      this.wsManager.addBot(botId, ws);
      // Handle successful connection
      this.ctx.botService.handleConnection(botId, ws);

      // Initialize socials for this bot (friend listeners, blocklist clearing, etc.)
      this.ctx.socialService.initializeBotSocials(botId);

      // Create bot state in game session manager
      this.ctx.gameSessionManager.createBotState(botId);

      // Initialize bot state and notify Lua bot:
      // - autoAcceptEnabled is true by default
      // - no active trade yet, so shouldAcceptRequests will be true
      this.ctx.gameSessionManager.updateBotStateAndNotify(botId, {
        isConnected: true,
        isAuthenticated: true,
      });

      // Trigger inventory sync immediately upon successful authentication
      this.triggerInventorySync(botId);

      this.lobbyCheck(botId).catch((err: unknown) =>
        this.logger.error("Lobby check failed", err),
      );
      if (!this.lobbyCheckInterval)
        this.lobbyCheckInterval = setInterval(
          () =>
            this.lobbyCheck(botId).catch((err: unknown) =>
              this.logger.error("Periodic lobby check failed", err),
            ),
          LOBBY_CLEANING_INTERVAL,
        );

      this.log("info", "Bot connected successfully", {
        botId,
        botName: bot.name,
        isAuthenticated: String(true),
      });
    } catch (error) {
      this.log("error", "Error handling bot connection", {
        error: error instanceof Error ? error.message : String(error),
      });
      ws.close(1011, "Internal server error");
    }
  }

  async validate(message: OnConnectMessage): Promise<boolean> {
    if (!message.id || !message.authToken) {
      this.log("info", "Missing required fields in connection message", {
        hasId: String(!!message.id),
        hasToken: String(!!message.authToken),
      });
      return false;
    }

    return true;
  }

  private isValidAuthToken(token: string): boolean {
    const botAuthToken = this.configService.get<string>("BOT_AUTH_TOKEN");
    return token === botAuthToken;
  }

  /**
   * Trigger inventory sync for newly connected bot
   * Event-driven approach - no polling needed
   */
  private async triggerInventorySync(botId: string): Promise<void> {
    try {
      this.log("info", "Triggering inventory sync for newly connected bot", {
        botId,
      });

      const syncTask = new InventorySyncTask(
        botId,
        this.ctx.botService.database,
        this.ctx.gameSessionManager,
        this.ctx.inventoryService,
      );

      // Execute in background - don't await to avoid blocking connection
      this.taskManagerService
        .executeTask(syncTask)
        .then((result) => {
          if (result) {
            this.log("info", "Inventory sync completed successfully", {
              botId,
            });
          } else {
            this.log("error", "Inventory sync failed", { botId });

            // Attempt one retry
            const retryTask = InventorySyncTask.createRetryTask(
              botId,
              0,
              this.ctx.botService.database,
              this.ctx.gameSessionManager,
              this.ctx.inventoryService,
            );
            if (retryTask) {
              this.log("info", "Retrying inventory sync", { botId });
              this.taskManagerService
                .executeTask(retryTask)
                .catch((err: unknown) =>
                  this.logger.error("Retry inventory sync failed", err),
                );
            }
          }
        })
        .catch((error: unknown) => {
          this.log("error", "Inventory sync error", {
            botId,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        });
    } catch (error) {
      this.log("error", "Failed to trigger inventory sync", {
        botId,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}
