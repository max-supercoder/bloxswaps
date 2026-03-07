import { Injectable } from "@nestjs/common";
import type { Bot } from "@bloxswaps/database";
import { LOBBY_CLEANING_INTERVAL } from "../../../../constants/bot.constants";
import type { BotWebSocket } from "../../../../common/types/connection.types";
import type { OnConnectMessage } from "../../schemas";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../../../../constants/webhook.constants";
import { checkImpersonation } from "../../utils/impersonation-detection";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";
import { WebSocketManagerService } from "../../websocket-manager.service";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import { TaskManagerService } from "../../../task/task-manager.service";
import { InventorySyncTask } from "../../../task/inventory-sync.task";
import { ConfigService } from "@nestjs/config";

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
      const players = await this.ctx.gameSessionManager.getAllLobbyPlayers(botId);

      await this.detectImpersonators(botId, players);
      await this.syncPendingInventories(botId, players);

      const botState = this.ctx.gameSessionManager.getBotState(botId);
      if (!botState?.currentTrade) await this.sendTradeRequests(botId, players);
    } catch (e) {
      this.logger.error("Lobby check error", e);
    }
  }

  private async detectImpersonators(botId: Bot["id"], players: Awaited<ReturnType<typeof this.ctx.gameSessionManager.getAllLobbyPlayers>>) {
    for (const player of players) {
      if (this.robloxBlockQueueService.hasDelayedBlock(player.userId)) continue;

      const isBot = await this.ctx.botService.database.getBotById(player.userId.toString());
      const usernameCheck = checkImpersonation(player.username);
      const displayNameCheck = checkImpersonation(player.displayName);
      const isLikelyImpersonator = usernameCheck.isImpersonator || displayNameCheck.isImpersonator;

      if (!isBot && isLikelyImpersonator) {
        const match = usernameCheck.isImpersonator ? usernameCheck : displayNameCheck;
        const method = match.isCloseToBotName
          ? match.hasCore && match.hasSwap
            ? "pattern+editdist"
            : "editdist"
          : "pattern";
        const bot = await this.ctx.botService.database.getBotById(botId);
        void this.ctx.notificationService.sendDiscordNotification(
          `**Impersonator Detected**\n` +
            `**Username:** ${player.username}\n` +
            `**Display Name:** ${player.displayName}\n` +
            `**Player ID:** ${player.userId}\n` +
            `**Bot:** ${bot?.name ?? botId}\n` +
            `**Detection:** ${method}\n` +
            `**Source:** lobby_check`,
          IMPERSONATION_ALERTS_WEBHOOK,
        );
        if (match.isCloseToBotName) await this.robloxBlockQueueService.blockUserImmediately(player.userId, botId);
      }
    }
  }

  private async syncPendingInventories(botId: Bot["id"], players: Awaited<ReturnType<typeof this.ctx.gameSessionManager.getAllLobbyPlayers>>) {
    for (const player of players) {
      if (this.robloxBlockQueueService.hasDelayedBlock(player.userId)) continue;

      const recentRequestId = await this.ctx.inventoryService
        .recentInventoryRequest(player.username)
        .then((r) => r.recentRequestId);

      if (recentRequestId) this.fetchAndUpdateUserInventory(botId, player.username);
    }
  }

  private async sendTradeRequests(botId: Bot["id"], players: Awaited<ReturnType<typeof this.ctx.gameSessionManager.getAllLobbyPlayers>>) {
    const playersWithTrades: string[] = [];

    for (const player of players) {
      if (this.robloxBlockQueueService.hasDelayedBlock(player.userId)) continue;

      const [userTrade, recentRequestId] = await Promise.all([
        this.ctx.tradeService.getUserTrade(player.username),
        this.ctx.inventoryService
          .recentInventoryRequest(player.username)
          .then((r) => r.recentRequestId),
      ]);

      if (!userTrade && !recentRequestId) {
        await this.robloxBlockQueueService.blockUser(player.userId, botId);
        continue;
      }

      if (userTrade) playersWithTrades.push(player.username);
    }

    const uniqueUsernames = Array.from(new Set(playersWithTrades));

    for (const username of uniqueUsernames) {
      try {
        const botState = this.ctx.gameSessionManager.getBotState(botId);
        if (botState?.currentTrade) break;
        await this.ctx.gameSessionManager.sendTradeRequest(botId, username);
        await new Promise((resolve) => setTimeout(resolve, 4000));
      } catch (error) {
        this.log("info", "Failed to send trade request", {
          botId,
          username,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  async handle(message: OnConnectMessage, ws: BotWebSocket): Promise<void> {
    try {
      const { id: botId, authToken } = message;

      this.log("info", "Bot connection attempt", { botId, hasToken: !!authToken });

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

      this.lobbyCheck(botId).catch((err: unknown) => this.logger.error("Lobby check failed", err));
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
      this.log("info", "Triggering inventory sync for newly connected bot", { botId });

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
            this.log("info", "Inventory sync completed successfully", { botId });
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
                .catch((err: unknown) => this.logger.error("Retry inventory sync failed", err));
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
