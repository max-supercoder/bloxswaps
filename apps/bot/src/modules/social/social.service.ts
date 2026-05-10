import type { Bot } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import noblox from "noblox.js";
import { BotService } from "../bot/bot.service";
import { TradeService } from "../trade/trade.service";
import { UserService } from "../user/user.service";
import { ConcurrencyManagerService } from "./concurrency-manager.service";
import { SOCIALS_CONFIG } from "./constants/social.constants";
import { CookieManagerService } from "./cookie-manager.service";
import { FriendRequestService } from "./friend-request.service";
import { CacheInstance } from "./social-cache.service";
import { SocialErrorService } from "./social-error.service";
import { SocialHttpService } from "./social-http.service";
import { SocialNotificationService } from "./social-notification.service";

/**
 * Socials Module - Main Orchestrator
 * Production-grade social features for bot management including friend requests,
 * user blocking/unblocking, and recovery services
 */
@Injectable()
export class SocialService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SocialService.name);

  // Track active blocklist clearing intervals per bot to prevent duplicates
  private readonly activeBlocklistIntervals = new Set<string>();
  private readonly blocklistIntervalRefs = new Map<
    string,
    ReturnType<typeof setInterval>
  >();

  // Cache for lobby owners
  private readonly lobbyOwnersCache = new CacheInstance<Bot[]>(
    SOCIALS_CONFIG.cache.lobbyOwners,
  );

  // Interval references for cleanup
  private friendCleanupIntervalRef: ReturnType<typeof setInterval> | null =
    null;
  private lobbyStatusPollingIntervalRef: ReturnType<typeof setInterval> | null =
    null;

  private cleanupInFlight = 0;
  private readonly cleanupWaiters: Array<() => void> = [];

  private async withCleanupSlot<T>(work: () => Promise<T>): Promise<T> {
    if (this.cleanupInFlight >= SOCIALS_CONFIG.concurrency.cleanupMaxParallel)
      await new Promise<void>((resolve) => this.cleanupWaiters.push(resolve));
    this.cleanupInFlight++;
    try {
      return await work();
    } finally {
      this.cleanupInFlight--;
      this.cleanupWaiters.shift()?.();
    }
  }

  constructor(
    private readonly cookieManager: CookieManagerService,
    private readonly friendRequestService: FriendRequestService,
    private readonly prisma: PrismaService,
    private readonly socialErrorService: SocialErrorService,
    private readonly socialHttpService: SocialHttpService,
    private readonly socialNotificationService: SocialNotificationService,
    private readonly concurrencyManager: ConcurrencyManagerService,
    private readonly botService: BotService,
    private readonly userService: UserService,
    private readonly tradeService: TradeService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.logger.log("Starting socials initialization...");

    try {
      const lobbyOwners = await this.getLobbyOwners(true);
      this.logger.log(`Found ${lobbyOwners.length} lobby owners`);
      const ownerIds = lobbyOwners.map((bot) => bot.id);
      this.logger.log(`Owner IDs: ${ownerIds.join(", ")}`);

      this.friendRequestService
        .setupAllListeners(ownerIds)
        .catch((err) =>
          this.logger.error("Error setting up friend request listeners:", err),
        );
      this.friendRequestService.startRefreshInterval(() =>
        this.getLobbyOwners().then((owners) => owners.map((o) => o.id)),
      );

      this.startFriendCleanupInterval();
      this.cleanFriends().catch((err) =>
        this.logger.error("Error in initial friend cleanup:", err),
      );
      this.startLobbyStatusPolling();

      this.logger.log("Starting blocklist clearing...");
      const CLEAR_BLOCKLIST_INTERVAL = 1000 * 60 * 2;
      for (const ownerId of ownerIds) {
        this.activeBlocklistIntervals.add(ownerId);

        // Fire-and-forget: don't block module init waiting for blocklist clears
        this.clearBlocklist(ownerId).catch(async (error) => {
          this.logger.error(
            `Error clearing blocklist for bot ${ownerId}:`,
            error,
          );
          await this.socialErrorService.logError(
            error,
            { operation: "Initial Blocklist Clearing", botId: ownerId },
            "medium",
          );
        });

        const intervalRef = setInterval(async () => {
          try {
            await this.clearBlocklist(ownerId);
          } catch (error) {
            this.logger.error(
              `Error in periodic blocklist clearing for bot ${ownerId}:`,
              error,
            );
            await this.socialErrorService.logError(
              error,
              { operation: "Periodic Blocklist Clearing", botId: ownerId },
              "medium",
            );
          }
        }, CLEAR_BLOCKLIST_INTERVAL);
        this.blocklistIntervalRefs.set(ownerId, intervalRef);
      }
      this.logger.log("Blocklist clearing setup complete");
    } catch (error) {
      this.logger.error("Error in socials initialization:", error);
      this.socialErrorService
        .logError(
          error,
          { operation: "Socials Module Initialization" },
          "critical",
        )
        .catch((err) =>
          this.logger.error("Error logging initialization failure:", err),
        );
    }
  }

  onModuleDestroy(): void {
    // Clear friend cleanup interval
    if (this.friendCleanupIntervalRef) {
      clearInterval(this.friendCleanupIntervalRef);
      this.friendCleanupIntervalRef = null;
    }

    // Clear lobby status polling interval
    if (this.lobbyStatusPollingIntervalRef) {
      clearInterval(this.lobbyStatusPollingIntervalRef);
      this.lobbyStatusPollingIntervalRef = null;
    }

    // Clear all blocklist intervals
    for (const [, intervalRef] of this.blocklistIntervalRefs) {
      clearInterval(intervalRef);
    }
    this.blocklistIntervalRefs.clear();
    this.activeBlocklistIntervals.clear();

    // Clean up friend request listeners
    this.friendRequestService.cleanupAllListeners();

    // Clear caches
    this.lobbyOwnersCache.clear();

    // Clear error tracking
    this.socialErrorService.clearErrorTracking();

    this.logger.log("Social service shut down gracefully");
  }

  /**
   * Get all lobby owners, using cache if available and not expired
   * @param forceRefresh Force refresh the cache even if not expired
   * @returns Array of lobby owner bots
   */
  async getLobbyOwners(forceRefresh = false): Promise<Bot[]> {
    const cacheKey = "lobby_owners";

    if (!forceRefresh) {
      const cached = this.lobbyOwnersCache.get(cacheKey);
      if (cached && cached.length > 0) return cached;
    }

    try {
      const lobbyOwners = await this.prisma.bot.findMany({
        where: { lobbyOwner: true },
      });
      this.lobbyOwnersCache.set(cacheKey, lobbyOwners);
      return lobbyOwners;
    } catch (error) {
      await this.socialErrorService.logError(
        error,
        { operation: "Get Lobby Owners", forceRefresh },
        "high",
      );

      const cached = this.lobbyOwnersCache.get(cacheKey);
      if (cached && cached.length > 0) return cached;

      throw error;
    }
  }

  /**
   * Clean friends for a single bot
   */
  private async cleanFriendsForBot(botId: string): Promise<void> {
    return this.withCleanupSlot(async () => {
      const activeTradeUserIds =
        await this.tradeService.getActiveTradeUserIds(botId);

      const success = await this.cookieManager.executeWithCookieRetry(
        botId,
        async (cookie) => {
          const friends = await noblox.getFriends(
            Number(botId),
            "friends.roblox.com",
            {
              session: cookie.cookie,
            },
          );

          if (!friends.data || friends.data.length === 0) return true;

          for (const friend of friends.data) {
            if (activeTradeUserIds.has(friend.id)) continue;

            try {
              await noblox.removeFriend(friend.id, "friends.roblox.com", {
                session: cookie.cookie,
              });
            } catch (error) {
              await this.socialErrorService.logError(
                error,
                { operation: "Remove Friend", botId, friendId: friend.id },
                "low",
                false,
              );
            }
          }

          return true;
        },
      );

      if (!success) {
        await this.socialErrorService.logError(
          new Error("Failed to clean friends after trying multiple cookies"),
          { operation: "Friend Cleanup", botId },
          "medium",
        );
      }
    });
  }

  /**
   * Clean all friends for all owners
   */
  private async cleanFriends(): Promise<void> {
    try {
      const lobbyOwners = await this.getLobbyOwners();

      await this.concurrencyManager.processBatch(lobbyOwners, async (owner) => {
        await this.cleanFriendsForBot(owner.id);
      });
    } catch (error) {
      await this.socialErrorService.logError(
        error,
        { operation: "Friend Cleanup Batch" },
        "high",
      );
    }
  }

  /**
   * Clear the blocklist for a specific bot
   */
  async clearBlocklist(
    botId: string,
    options?: { unblockBanned?: boolean },
  ): Promise<void> {
    return this.withCleanupSlot(async () => {
      const cookie = await this.cookieManager.getValidCookie(botId);
      if (!cookie) throw new Error("No valid cookie found for bot");

      const blockedUserIds = await this.getBlockedUserIds(cookie.cookie);
      this.logger.log(
        `Found ${blockedUserIds.length} blocked users for bot ${botId}`,
      );
      if (blockedUserIds.length === 0) return;

      let userIdsToUnblock = blockedUserIds;
      if (!options?.unblockBanned) {
        const bannedIds = await this.userService.getBannedUserIds(
          blockedUserIds.map(String),
        );
        userIdsToUnblock = blockedUserIds.filter(
          (id) => !bannedIds.has(String(id)),
        );
      }

      const results = await this.unblockUsersInBatches(
        userIdsToUnblock,
        botId,
        cookie.cookie,
      );
      this.logger.log(
        `Blocklist cleared for bot ${botId}: ${results.success} unblocked, ${results.failure} failed`,
      );
    });
  }

  private async getBlockedUserIds(cookie: string): Promise<number[]> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const result = await noblox.getBlockedUsers(
          undefined,
          "apis.roblox.com",
          { session: cookie },
        );
        return result.blockedUserIds;
      } catch (error) {
        if (attempt === 3)
          throw new Error(
            `Failed to get blocked users after 3 attempts: ${error instanceof Error ? error.message : "Unknown error"}`,
          );
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
    throw new Error("Failed to get blocked users");
  }

  private async unblockUserWithRetry(
    userId: number,
    botId: string,
    cookie: string,
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await noblox.unblock(userId, "apis.roblox.com", { session: cookie });
        return true;
      } catch (error) {
        if (attempt === 3) {
          await this.socialErrorService.logError(
            error,
            { operation: "Unblock User", botId, userId: userId.toString() },
            "low",
          );
          return false;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
    return false;
  }

  private async unblockUsersInBatches(
    userIds: number[],
    botId: string,
    cookie: string,
  ): Promise<{ success: number; failure: number }> {
    const { unblockBatchSize, unblockBatchDelayMs } =
      SOCIALS_CONFIG.concurrency;
    let success = 0;
    let failure = 0;

    for (let i = 0; i < userIds.length; i += unblockBatchSize) {
      const batch = userIds.slice(i, i + unblockBatchSize);
      const results = await Promise.all(
        batch.map((id) => this.unblockUserWithRetry(id, botId, cookie)),
      );

      for (const result of results) {
        if (result) success++;
        else failure++;
      }

      if (i + unblockBatchSize < userIds.length)
        await new Promise((resolve) =>
          setTimeout(resolve, unblockBatchDelayMs),
        );
    }

    return { success, failure };
  }

  /**
   * Start the auto-clean interval for friends
   */
  private startFriendCleanupInterval(): void {
    this.friendCleanupIntervalRef = setInterval(async () => {
      try {
        await this.cleanFriends();
      } catch (error) {
        await this.socialErrorService.logError(
          error,
          { operation: "Friend Cleanup Interval" },
          "critical",
        );
      }
    }, SOCIALS_CONFIG.intervals.friendCleanup);
  }

  /**
   * Check if a bot is in the lobby
   * @param owner Bot owner information
   */
  private async checkBotInLobby(owner: Bot): Promise<void> {
    if (!owner.placeId) {
      await this.socialErrorService.logError(
        new Error("Bot has no placeId configured"),
        { operation: "Lobby Check", botId: owner.id },
        "medium",
        false,
      );
      return;
    }

    const result = await this.cookieManager.executeWithCookieRetry(
      owner.id,
      async (cookie) => {
        // placeId is guaranteed non-null by the guard clause above
        const placeId = owner.placeId as string;
        const isBotInLobby = await this.socialHttpService.isBotInLobby(
          placeId,
          owner.id,
          cookie.cookie,
        );

        if (!isBotInLobby) {
          await this.socialErrorService.logError(
            new Error("Bot not found in lobby"),
            {
              operation: "Lobby Check",
              botId: owner.id,
              placeId: owner.placeId,
            },
            "high",
          );

          await this.socialNotificationService.sendAlertNotification(
            `Lobby Check: Bot ${owner.id} NOT found in the lobby for game ${owner.placeId}! Initiating reconnect or requires check.`,
          );

          this.botService.handleDisconnection(owner.id);
        }

        return true;
      },
    );

    if (!result) {
      await this.socialErrorService.logError(
        new Error("Error fetching lobby status after trying multiple cookies"),
        { operation: "Lobby Check", botId: owner.id },
        "high",
      );
    }
  }

  /**
   * Start lobby status polling
   */
  private startLobbyStatusPolling(): void {
    this.lobbyStatusPollingIntervalRef = setInterval(async () => {
      try {
        const lobbyOwners = await this.getLobbyOwners();
        for (const owner of lobbyOwners) {
          await this.checkBotInLobby(owner);
        }
      } catch (error) {
        this.logger.error("Error in lobby status polling:", error);
      }
    }, SOCIALS_CONFIG.intervals.lobbyStatusPoll);
  }

  /**
   * Send a friend request to a specific bot
   * @param botId Bot ID to send friend request to
   * @param targetUserId User ID to send friend request to
   * @returns Boolean indicating if friend request was sent
   */
  async sendFriendRequest(
    botId: string,
    targetUserId: string,
  ): Promise<boolean> {
    const result = await this.cookieManager.executeWithCookieRetry(
      botId,
      async (cookie) => {
        await noblox.sendFriendRequest(
          Number(targetUserId),
          "friends.roblox.com",
          {
            session: cookie.cookie,
          },
        );
        return true;
      },
    );

    if (!result) {
      await this.socialErrorService.logError(
        new Error(
          "Failed to send friend request after trying multiple cookies",
        ),
        { operation: "Send Friend Request", botId, targetUserId },
        "medium",
      );
    }

    return result === true;
  }

  /**
   * Initialize socials for a specific bot
   * @param botId Bot ID to initialize socials for
   */
  async initializeBotSocials(botId: string): Promise<void> {
    try {
      const lobbyOwners = await this.getLobbyOwners(true);
      const isLobbyOwner = lobbyOwners.some((owner) => owner.id === botId);
      if (!isLobbyOwner) return;

      await this.friendRequestService.setupAllListeners([botId]);

      if (!this.activeBlocklistIntervals.has(botId)) {
        const CLEAR_BLOCKLIST_INTERVAL = 1000 * 60 * 2;
        this.activeBlocklistIntervals.add(botId);

        // Run friend clean and blocklist clear in parallel
        await Promise.all([
          this.cleanFriendsForBot(botId),
          this.clearBlocklist(botId).catch((error) => {
            this.logger.error(
              `Error clearing blocklist for bot ${botId}:`,
              error,
            );
          }),
        ]);

        const intervalRef = setInterval(async () => {
          try {
            await this.clearBlocklist(botId);
          } catch (error) {
            this.logger.error(
              `Error in periodic blocklist clearing for bot ${botId}:`,
              error,
            );
          }
        }, CLEAR_BLOCKLIST_INTERVAL);
        this.blocklistIntervalRefs.set(botId, intervalRef);
      }

      this.logger.log(`Socials initialized for bot ${botId}`);
    } catch (error) {
      this.logger.error(`Error initializing socials for bot ${botId}:`, error);
    }
  }
}
