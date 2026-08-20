import {
  actionableLegs,
  checkImpersonationPair,
  LOBBY_COUNT_TTL_SECONDS,
} from "@bloxswaps/common";
import { type Bot, BotTradeStatus, Role } from "@bloxswaps/database";
import { PubSubService, RedisService } from "@bloxswaps/nest";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { BotWebSocket } from "../../../../common/types/connection.types";
import { isFirstInWindow } from "../../../../common/utils/discord-notification";
import {
  IMPERSONATION_ALERT_WINDOW_MS,
  LOBBY_CLEANING_INTERVAL,
} from "../../../../constants/bot.constants";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import { InventorySyncTask } from "../../../task/inventory-sync.task";
import { TaskManagerService } from "../../../task/task-manager.service";
import { BotStatePublisherService } from "../../bot-state-publisher.service";
import type { GameSessionManagerService } from "../../game-session-manager.service";
import type { OnConnectMessage } from "../../schemas";
import { WebSocketManagerService } from "../../websocket-manager.service";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

type LobbyPlayer = Awaited<
  ReturnType<GameSessionManagerService["getAllLobbyPlayers"]>
>[number];
type PlayerWithTradeStatus = LobbyPlayer &
  Awaited<ReturnType<BaseEventHandler["getPlayerTradeStatus"]>> & {
    isBot: boolean;
  };

/**
 * Handles bot connection and authentication
 * Replaces the old 'set_bot' event with cleaner naming
 */
@Injectable()
export class ConnectionHandler extends BaseEventHandler<OnConnectMessage> {
  readonly eventName = "on_connect";

  private readonly lobbyCheckIntervals = new Map<Bot["id"], NodeJS.Timeout>();
  private readonly lobbyChecksInFlight = new Set<Bot["id"]>();
  private readonly idleSightings = new Map<Bot["id"], Map<number, number>>();
  // Last successfully published occupancy per bot — a failed publish stays eligible for retry next check.
  private readonly publishedLobbyCounts = new Map<Bot["id"], number>();
  private static readonly IDLE_CYCLES_BEFORE_IMMEDIATE_BLOCK = 3;

  constructor(
    ctx: HandlerContext,
    private readonly wsManager: WebSocketManagerService,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly taskManagerService: TaskManagerService,
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
    private readonly pubSub: PubSubService,
    private readonly botStatePublisher: BotStatePublisherService,
  ) {
    super(ctx);
  }

  // Lobby occupancy for the web (count includes the bot itself: 5/12 = seats taken). The redis
  // write refreshes the dead-man TTL every check; the publish is deduped against the last success.
  // Both fire-and-forget: the next lobby check retries.
  private syncLobbyCount(botId: Bot["id"], playerCount: number): void {
    this.botStatePublisher.recordLobbyReconcile(botId, playerCount);
    this.redis
      .setBotLobbyCount(botId, playerCount, LOBBY_COUNT_TTL_SECONDS)
      .catch((error) =>
        this.logger.error(`Failed to write lobby count for ${botId}:`, error),
      );
    if (this.publishedLobbyCounts.get(botId) === playerCount) return;
    this.pubSub
      .publish("bot:lobby", { botId, playerCount })
      .then(() => this.publishedLobbyCounts.set(botId, playerCount))
      .catch((error) =>
        this.logger.error(`Failed to publish bot:lobby for ${botId}:`, error),
      );
  }

  // Bot went down: delete the redis key eagerly instead of waiting out the TTL, and push the empty
  // lobby to subscribers — a live count is always ≥1 (the bot holds a seat), so 0 means "lobby gone".
  private clearLobbyCount(botId: Bot["id"]): void {
    this.publishedLobbyCounts.delete(botId);
    this.botStatePublisher.clearLobby(botId);
    this.redis
      .clearBotLobbyCount(botId)
      .catch((error) =>
        this.logger.error(`Failed to clear lobby count for ${botId}:`, error),
      );
    this.pubSub
      .publish("bot:lobby", { botId, playerCount: 0 })
      .catch((error) =>
        this.logger.error(`Failed to publish bot:lobby for ${botId}:`, error),
      );
  }

  private getIdleSightings(botId: Bot["id"]): Map<number, number> {
    const existing = this.idleSightings.get(botId);
    if (existing) return existing;

    const created = new Map<number, number>();
    this.idleSightings.set(botId, created);
    return created;
  }

  private clearIdleSighting(botId: Bot["id"], userId: number): void {
    const sightings = this.idleSightings.get(botId);
    if (!sightings) return;

    sightings.delete(userId);
    if (sightings.size === 0) this.idleSightings.delete(botId);
  }

  private async lobbyCheck(botId: Bot["id"]) {
    if (this.lobbyChecksInFlight.has(botId)) return;
    this.lobbyChecksInFlight.add(botId);

    try {
      const botState = this.ctx.gameSessionManager.getBotState(botId);
      if (!botState?.isConnected) {
        const interval = this.lobbyCheckIntervals.get(botId);
        if (interval) {
          clearInterval(interval);
          this.lobbyCheckIntervals.delete(botId);
        }
        this.idleSightings.delete(botId);
        this.clearLobbyCount(botId);
        return;
      }

      const players =
        await this.ctx.gameSessionManager.getAllLobbyPlayers(botId);
      this.syncLobbyCount(botId, players.length);

      const statuses = await Promise.all(
        players.map(async (player) => {
          const [{ user, userTrade, recentRequestId }, bot] = await Promise.all(
            [
              this.getPlayerTradeStatus(player.userId.toString()),
              this.ctx.prisma.bot.findUnique({
                where: { id: player.userId.toString() },
              }),
            ],
          );

          return {
            ...player,
            user,
            userTrade,
            recentRequestId,
            isBot: Boolean(bot),
          };
        }),
      );

      await Promise.all([
        this.detectImpersonators(botId, statuses),
        this.syncPendingInventories(botId, statuses),
        this.clearIdlePlayers(botId, statuses),
        this.markJoinedTrades(botId, statuses),
      ]);

      const currentState = this.ctx.gameSessionManager.getBotState(botId);
      if (!currentState?.currentTrade)
        await this.sendTradeRequests(botId, statuses);
    } catch (e) {
      this.logger.error("Lobby check error", e);
    } finally {
      this.lobbyChecksInFlight.delete(botId);
    }
  }

  private async detectImpersonators(
    botId: Bot["id"],
    players: PlayerWithTradeStatus[],
  ) {
    for (const player of players) {
      const impersonation = checkImpersonationPair(
        player.username,
        player.displayName,
      );
      const isLikelyImpersonator = impersonation.isImpersonator;

      if (!player.isBot && isLikelyImpersonator) {
        const method = impersonation.method;
        const bot = await this.ctx.prisma.bot.findUnique({
          where: { id: botId },
        });
        if (
          isFirstInWindow(
            `impersonator:${botId}:${player.userId}`,
            IMPERSONATION_ALERT_WINDOW_MS,
          )
        )
          this.ctx.notificationService.queueDiscordNotification(
            `**Impersonator Detected**\n` +
              `**Username:** ${player.username}\n` +
              `**Display Name:** ${player.displayName}\n` +
              `**Player ID:** ${player.userId}\n` +
              `**Bot:** ${bot?.name ?? botId}\n` +
              `**Detection:** ${method}\n` +
              `**Source:** lobby_check`,
            IMPERSONATION_ALERTS_WEBHOOK,
          );
        if (impersonation.isCloseToBotName) {
          void this.ctx.userService
            .banByRobloxUserId(
              player.userId.toString(),
              `Impersonation detected via lobby_check (${method})`,
            )
            .catch((error) =>
              this.logger.error("Failed to ban impersonator", {
                playerId: String(player.userId),
                error,
              }),
            );
          await this.robloxBlockQueueService.blockUserImmediately(
            player.userId,
            botId,
            { isImpersonator: true },
          );
        }
      }
    }
  }

  private async syncPendingInventories(
    botId: Bot["id"],
    statuses: PlayerWithTradeStatus[],
  ) {
    for (const player of statuses) {
      if (player.user && player.recentRequestId)
        void this.fetchAndUpdateUserInventory(
          botId,
          player.user.id,
          player.username,
        );
    }
  }

  private async clearIdlePlayers(
    botId: Bot["id"],
    statuses: PlayerWithTradeStatus[],
  ) {
    const idleSightings = this.getIdleSightings(botId);
    const currentPlayerIds = new Set(statuses.map((p) => p.userId));
    for (const userId of idleSightings.keys()) {
      if (!currentPlayerIds.has(userId)) this.clearIdleSighting(botId, userId);
    }

    for (const player of statuses) {
      if (player.isBot) {
        this.clearIdleSighting(botId, player.userId);
        continue;
      }

      // Player has a trade with a different bot — wrong lobby, kick them
      if (
        player.userTrade &&
        !player.userTrade.botTrades.some(
          (bt) =>
            bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
        )
      ) {
        this.clearIdleSighting(botId, player.userId);
        await this.robloxBlockQueueService.blockUser(player.userId, botId);
        continue;
      }

      if (
        player.userTrade ||
        player.recentRequestId ||
        this.robloxBlockQueueService.hasDelayedBlock(player.userId, botId) ||
        this.robloxBlockQueueService.isUserBlocked(player.userId, botId)
      ) {
        this.clearIdleSighting(botId, player.userId);
        continue;
      }

      // Pending block stuck in rate-limited queue — escalate to immediate
      if (this.robloxBlockQueueService.hasPendingBlock(player.userId, botId)) {
        this.clearIdleSighting(botId, player.userId);
        await this.robloxBlockQueueService.blockUserImmediately(
          player.userId,
          botId,
        );
        continue;
      }

      const sightings = (idleSightings.get(player.userId) ?? 0) + 1;
      idleSightings.set(player.userId, sightings);

      if (sightings >= ConnectionHandler.IDLE_CYCLES_BEFORE_IMMEDIATE_BLOCK) {
        this.clearIdleSighting(botId, player.userId);
        await this.robloxBlockQueueService.blockUserImmediately(
          player.userId,
          botId,
        );
      } else {
        await this.robloxBlockQueueService.blockUser(player.userId, botId);
      }
    }
  }

  // Mark trades joined for players sitting in this bot's lobby — covers users who
  // were already in the lobby when they created the trade, so player_joined fired
  // before the trade existed and never recorded the join.
  private async markJoinedTrades(
    botId: Bot["id"],
    statuses: PlayerWithTradeStatus[],
  ) {
    const joins: Promise<void>[] = [];
    for (const player of statuses) {
      const trade = player.userTrade;
      const leg = trade?.botTrades.find(
        (bt) => bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
      );
      if (trade && leg)
        joins.push(this.ctx.tradeService.markBotTradeJoined(trade, leg.id));
    }
    await Promise.all(joins);
  }

  private async sendTradeRequests(
    botId: Bot["id"],
    statuses: PlayerWithTradeStatus[],
  ) {
    const waiting = statuses.filter(
      (p) =>
        actionableLegs(p.userTrade?.botTrades ?? []).some(
          (leg) => leg.botId === botId,
        ) && !this.robloxBlockQueueService.hasDelayedBlock(p.userId, botId),
    );

    // Read from players already holding a leg here, so an idle admin can never hold the bot open
    const admins = waiting.filter((p) => p.user?.roles.includes(Role.ADMIN));
    const serving = admins.length > 0 ? admins : waiting;

    const uniqueUsernames = Array.from(new Set(serving.map((p) => p.username)));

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
      const { id: botId, authToken, jobId } = message;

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
      const bot = await this.ctx.prisma.bot.findUnique({
        where: { id: botId },
      });

      if (!bot) {
        this.log("info", "Bot not found in database", { botId });
        ws.close(1008, "Bot not found");
        return;
      }

      // Set up WebSocket properties
      ws.id = botId;
      ws.isAuthenticated = true;

      // Set even when absent: a bot on the older lua would otherwise keep the job id of
      // whichever session reported one last, and read as sitting in a server it has left.
      this.ctx.botService.setReportedJobId(botId, jobId ?? null);

      // Register with WebSocket manager
      this.wsManager.addBot(botId, ws);
      // Handle successful connection
      this.ctx.botService.handleConnection(botId, ws);

      // Initialize socials for this bot (friend listeners, blocklist clearing, etc.)
      this.ctx.socialService.initializeBotSocials(botId);

      // Create bot state in game session manager
      this.ctx.gameSessionManager.createBotState(botId);

      // Initialize bot state and notify Lua bot:
      // - no active trade yet (currentBotTradeId = nil), so Lua will auto-accept
      this.ctx.gameSessionManager.updateBotStateAndNotify(botId, {
        isConnected: true,
        isAuthenticated: true,
      });

      this.botStatePublisher.publish(botId);

      // Trigger inventory sync immediately upon successful authentication
      this.triggerInventorySync(botId);

      this.lobbyCheck(botId).catch((err: unknown) =>
        this.logger.error("Lobby check failed", err),
      );
      const existingInterval = this.lobbyCheckIntervals.get(botId);
      if (existingInterval) clearInterval(existingInterval);
      this.lobbyCheckIntervals.set(
        botId,
        setInterval(
          () =>
            this.lobbyCheck(botId).catch((err: unknown) =>
              this.logger.error("Periodic lobby check failed", err),
            ),
          LOBBY_CLEANING_INTERVAL,
        ),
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
        this.ctx.prisma,
        this.ctx.gameSessionManager,
        this.ctx.inventoryService,
      );

      // Execute in background - don't await to avoid blocking connection
      this.taskManagerService
        .executeTask(syncTask)
        .then((result) => {
          if (result) {
            this.botStatePublisher.recordInventorySync(botId);
            this.log("info", "Inventory sync completed successfully", {
              botId,
            });
          } else {
            this.log("error", "Inventory sync failed", { botId });

            // Attempt one retry
            const retryTask = InventorySyncTask.createRetryTask(
              botId,
              0,
              this.ctx.prisma,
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
