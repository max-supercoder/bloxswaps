import {
  type BotLists,
  type BotSessionState,
  FRIEND_REQUEST_SWEEP_MAX_PAGES,
  LIST_CLEANUP_THRESHOLD,
  ROBLOX_DECLINE_FRIEND_REQUEST_RATE_LIMIT,
  ROBLOX_UNBLOCK_RATE_LIMIT,
  ROBLOX_UNFRIEND_RATE_LIMIT,
  STALE_FRIEND_REQUEST_AGE_MS,
} from "@bloxswaps/common";
import type { Bot, BotCookie } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import {
  isRateLimited,
  RobloxApiError,
  RobloxClient,
  rateLimitResetMs,
} from "@bloxswaps/roblox";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { BotService } from "../bot/bot.service";
import { TradeService } from "../trade/trade.service";
import { UserService } from "../user/user.service";
import {
  LOBBY_CHECK_MISSES_BEFORE_RESTART,
  SOCIALS_CONFIG,
} from "./constants/social.constants";
import { CookieManagerService } from "./cookie-manager.service";
import { FriendRequestService } from "./friend-request.service";
import { CacheInstance } from "./social-cache.service";
import { SocialErrorService } from "./social-error.service";
import { SocialNotificationService } from "./social-notification.service";

// A 429 only clears when Roblox's window resets (13-40s), so a fixed 1s/2s backoff just burns retries in the same window.
function retryDelayMs(error: unknown, attempt: number): number {
  if (error instanceof RobloxApiError && isRateLimited(error))
    return rateLimitResetMs(error);
  return 1000 * attempt;
}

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

  // Readings the sweeps below already take and then discard — the ops read model reports them.
  // Only ever written from a check that actually returned, so a missing entry is "not measured".
  private readonly inOwnServer = new Map<
    Bot["id"],
    NonNullable<BotSessionState["inOwnServer"]>
  >();
  private readonly friendCounts = new Map<Bot["id"], BotLists["friends"]>();
  private readonly blocklistCounts = new Map<
    Bot["id"],
    BotLists["blocklist"]
  >();

  // Interval references for cleanup
  private friendCleanupIntervalRef: ReturnType<typeof setInterval> | null =
    null;
  private lobbyStatusPollingIntervalRef: ReturnType<typeof setInterval> | null =
    null;

  /** Consecutive lobby checks that said "not in lobby", per bot. */
  private readonly lobbyCheckMisses = new Map<Bot["id"], number>();

  private friendRequestCleanupIntervalRef: ReturnType<
    typeof setInterval
  > | null = null;

  private friendCleanupInFlight = false;
  private friendRequestCleanupInFlight = false;
  private isShuttingDown = false;
  // Timer -> the waiter it releases, so shutdown can both cancel it and let its sweep fall through
  private readonly staggerTimers = new Map<
    ReturnType<typeof setTimeout>,
    () => void
  >();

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
    private readonly roblox: RobloxClient,
    private readonly socialNotificationService: SocialNotificationService,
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
      // The socket can stop delivering without ever reporting an error, so the accept path does not
      // depend on it alone
      this.friendRequestService.startPendingSweep(() =>
        this.getLobbyOwners().then((owners) => owners.map((o) => o.id)),
      );

      this.startFriendCleanupInterval();
      this.cleanFriends().catch((err) =>
        this.logger.error("Error in initial friend cleanup:", err),
      );
      this.startFriendRequestCleanupInterval();
      this.declineStaleRequests().catch((err) =>
        this.logger.error("Error in initial friend request cleanup:", err),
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

    // Clear friend request cleanup interval and any sweep still waiting out its stagger
    this.isShuttingDown = true;
    if (this.friendRequestCleanupIntervalRef) {
      clearInterval(this.friendRequestCleanupIntervalRef);
      this.friendRequestCleanupIntervalRef = null;
    }
    for (const [timer, release] of this.staggerTimers) {
      clearTimeout(timer);
      release();
    }
    this.staggerTimers.clear();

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
        where: { lobbyOwner: true, enabled: true },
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
   * Clean friends for a single bot. By default skips users in an active trade;
   * pass `unconditional` to remove every friend regardless.
   */
  private async cleanFriendsForBot(
    botId: Bot["id"],
    options?: { unconditional?: boolean },
  ): Promise<void> {
    return this.withCleanupSlot(async () => {
      try {
        await this.cookieManager.executeWithCookieRetry(
          botId,
          async (cookie) => {
            const friends = await this.roblox.getFriends(
              Number(botId),
              cookie.cookie,
            );
            this.friendCounts.set(botId, friends.length);

            // Escalate to an unconditional sweep once the list crosses the threshold.
            const unconditional =
              options?.unconditional || friends.length > LIST_CLEANUP_THRESHOLD;
            const activeTradeUserIds = unconditional
              ? new Set<number>()
              : await this.tradeService.getActiveTradeUserIds(botId);

            const friendIds = friends
              .filter((friend) => !activeTradeUserIds.has(friend.id))
              .map((friend) => friend.id);
            if (friendIds.length === 0) return true;

            const results = await this.runInBatches(
              friendIds,
              (id) => this.removeFriendWithRetry(id, botId, cookie.cookie),
              ROBLOX_UNFRIEND_RATE_LIMIT,
            );
            this.logger.log(
              `Friends cleaned for bot ${botId}${unconditional ? " (unconditional)" : ""}: ${results.success} removed, ${results.failure} failed`,
            );
            return true;
          },
        );
      } catch (error) {
        await this.socialErrorService.logError(
          error,
          { operation: "Friend Cleanup", botId },
          "medium",
        );
      }
    });
  }

  /**
   * Decline the requests a bot has been sitting on. The ones we never accept - no active trade, or
   * only proving account ownership to log in - otherwise pile up forever.
   */
  private async declineStaleRequestsForBot(botId: Bot["id"]): Promise<void> {
    return this.withCleanupSlot(async () => {
      try {
        await this.cookieManager.executeWithCookieRetry(
          botId,
          async (cookie) => {
            const cutoff = Date.now() - STALE_FRIEND_REQUEST_AGE_MS;
            const senderIds: number[] = [];

            // The list is not ordered by sentAt, so a stale request can sit on any page - capped because a pass only declines 10 a minute anyway, and the next one picks up the rest
            let cursor = "";
            for (let page = 0; page < FRIEND_REQUEST_SWEEP_MAX_PAGES; page++) {
              const read = await this.roblox.getFriendRequests(
                cookie.cookie,
                cursor,
              );
              for (const { friendRequest } of read.requests)
                if (new Date(friendRequest.sentAt).getTime() < cutoff)
                  senderIds.push(friendRequest.senderId);
              // Roblox ends the list with a null cursor; an empty one would feed back as the start cursor and read page one forever
              if (!read.nextCursor) break;
              cursor = read.nextCursor;
            }
            if (senderIds.length === 0) return true;

            const results = await this.runInBatches(
              senderIds,
              (id) =>
                this.declineFriendRequestWithRetry(id, botId, cookie.cookie),
              ROBLOX_DECLINE_FRIEND_REQUEST_RATE_LIMIT,
            );
            this.logger.log(
              `Friend requests cleaned for bot ${botId}: ${results.success} declined, ${results.failure} failed`,
            );
            return true;
          },
        );
      } catch (error) {
        await this.socialErrorService.logError(
          error,
          { operation: "Friend Request Cleanup", botId },
          "medium",
        );
      }
    });
  }

  /**
   * Decline stale friend requests across the fleet
   */
  private async declineStaleRequests(): Promise<void> {
    // Skip if the previous staggered sweep is still draining
    if (this.friendRequestCleanupInFlight) return;
    this.friendRequestCleanupInFlight = true;
    try {
      // Every enabled bot, not just lobby owners — a login challenge can point at any of them
      const bots = await this.prisma.bot.findMany({
        where: { enabled: true },
        select: { id: true },
      });
      // Spread across minutes, not the whole day - the delay restarts with the process, so a day-long window would leave a bot that keeps drawing a late slot never swept
      const window = SOCIALS_CONFIG.intervals.friendRequestCleanupStagger;

      await Promise.all(
        bots.map(async ({ id }) => {
          // Tracked so shutdown can drop them - a pending timer holds the event loop open for the whole stagger window
          await new Promise<void>((resolve) => {
            const timer = setTimeout(
              () => {
                this.staggerTimers.delete(timer);
                resolve();
              },
              Math.floor(Math.random() * window),
            );
            this.staggerTimers.set(timer, resolve);
          });
          if (this.isShuttingDown) return;

          await this.declineStaleRequestsForBot(id).catch((err) =>
            this.logger.error(
              `Friend request cleanup failed for bot ${id}`,
              err,
            ),
          );
        }),
      );
    } catch (error) {
      await this.socialErrorService.logError(
        error,
        { operation: "Friend Request Cleanup Batch" },
        "high",
      );
    } finally {
      this.friendRequestCleanupInFlight = false;
    }
  }

  /**
   * Clean all friends for all owners
   */
  private async cleanFriends(): Promise<void> {
    // Skip if the previous staggered sweep is still draining
    if (this.friendCleanupInFlight) return;
    this.friendCleanupInFlight = true;
    try {
      const lobbyOwners = await this.getLobbyOwners();
      const window = SOCIALS_CONFIG.intervals.friendCleanup;

      // Spread each bot randomly across the window so the fleet never sweeps
      // Roblox in the same instant — a synchronized sweep dropped every bot at once.
      await Promise.all(
        lobbyOwners.map(async (owner) => {
          await new Promise((resolve) =>
            setTimeout(resolve, Math.floor(Math.random() * window)),
          );
          await this.cleanFriendsForBot(owner.id).catch((err) =>
            this.logger.error(`Friend cleanup failed for bot ${owner.id}`, err),
          );
        }),
      );
    } catch (error) {
      await this.socialErrorService.logError(
        error,
        { operation: "Friend Cleanup Batch" },
        "high",
      );
    } finally {
      this.friendCleanupInFlight = false;
    }
  }

  /**
   * Clear the blocklist for a specific bot
   */
  async clearBlocklist(
    botId: Bot["id"],
    options?: { unblockBanned?: boolean },
  ): Promise<void> {
    return this.withCleanupSlot(async () => {
      const cookie = await this.cookieManager.getValidCookie(botId);
      if (!cookie) throw new Error("No valid cookie found for bot");

      const blockedUserIds = await this.getBlockedUserIds(cookie.cookie);
      this.blocklistCounts.set(botId, blockedUserIds.length);
      this.logger.log(
        `Found ${blockedUserIds.length} blocked users for bot ${botId}`,
      );
      if (blockedUserIds.length === 0) return;

      // Escalate to unblocking banned users too once the list crosses the threshold.
      const unblockBanned =
        options?.unblockBanned ||
        blockedUserIds.length > LIST_CLEANUP_THRESHOLD;

      let userIdsToUnblock = blockedUserIds;
      if (!unblockBanned) {
        const bannedIds = await this.userService.getBannedUserIds(
          blockedUserIds.map(String),
        );
        userIdsToUnblock = blockedUserIds.filter(
          (id) => !bannedIds.has(String(id)),
        );
      }

      const results = await this.runInBatches(
        userIdsToUnblock,
        (id) => this.unblockUserWithRetry(id, botId, cookie.cookie),
        ROBLOX_UNBLOCK_RATE_LIMIT,
      );
      this.logger.log(
        `Blocklist cleared for bot ${botId}${unblockBanned ? " (unconditional)" : ""}: ${results.success} unblocked, ${results.failure} failed`,
      );
    });
  }

  /**
   * Unconditional manual cleanup for one bot — unfriends EVERYONE (no active-trade
   * exemption) and unblocks EVERYONE (including banned users). Triggered via Socket.IO.
   */
  async cleanupBot(botId: string): Promise<void> {
    await this.cleanFriendsForBot(botId, { unconditional: true });
    await this.clearBlocklist(botId, { unblockBanned: true });
  }

  private async getBlockedUserIds(cookie: string): Promise<number[]> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const result = await this.roblox.getBlockedUserIds(cookie);
        return result;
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
    botId: Bot["id"],
    cookie: BotCookie["cookie"],
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await this.roblox.unblock(userId, cookie);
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
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs(error, attempt)),
        );
      }
    }
    return false;
  }

  private async removeFriendWithRetry(
    friendId: number,
    botId: Bot["id"],
    cookie: BotCookie["cookie"],
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await this.roblox.removeFriend(friendId, cookie);
        return true;
      } catch (error) {
        if (attempt === 3) {
          await this.socialErrorService.logError(
            error,
            { operation: "Remove Friend", botId, friendId },
            "low",
          );
          return false;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs(error, attempt)),
        );
      }
    }
    return false;
  }

  private async declineFriendRequestWithRetry(
    senderId: number,
    botId: Bot["id"],
    cookie: BotCookie["cookie"],
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await this.roblox.declineFriendRequest(senderId, cookie);
        return true;
      } catch (error) {
        if (attempt === 3) {
          await this.socialErrorService.logError(
            error,
            { operation: "Decline Friend Request", botId, senderId },
            "low",
          );
          return false;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs(error, attempt)),
        );
      }
    }
    return false;
  }

  // Runs a per-item Roblox op (unfriend/unblock) in small paced batches to avoid rate limits.
  private async runInBatches(
    ids: number[],
    op: (id: number) => Promise<boolean>,
    ratePerMinute: number,
  ): Promise<{ success: number; failure: number }> {
    const { cleanupBatchSize } = SOCIALS_CONFIG.concurrency;
    // Pace batches to the endpoint's real rate budget — a fixed delay overran the limit and 429'd the sweep.
    const batchDelayMs = Math.ceil((cleanupBatchSize / ratePerMinute) * 60_000);
    let success = 0;
    let failure = 0;

    for (let i = 0; i < ids.length; i += cleanupBatchSize) {
      const batch = ids.slice(i, i + cleanupBatchSize);
      const results = await Promise.all(batch.map(op));

      for (const result of results) {
        if (result) success++;
        else failure++;
      }

      if (i + cleanupBatchSize < ids.length)
        await new Promise((resolve) => setTimeout(resolve, batchDelayMs));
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
   * Start the auto-decline interval for pending friend requests
   */
  private startFriendRequestCleanupInterval(): void {
    this.friendRequestCleanupIntervalRef = setInterval(async () => {
      try {
        await this.declineStaleRequests();
      } catch (error) {
        await this.socialErrorService.logError(
          error,
          { operation: "Friend Request Cleanup Interval" },
          "critical",
        );
      }
    }, SOCIALS_CONFIG.intervals.friendRequestCleanup);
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
    const placeId = owner.placeId;

    try {
      await this.cookieManager.executeWithCookieRetry(
        owner.id,
        async (cookie) => {
          const servers = await this.roblox.getPrivateServers(
            Number(placeId),
            cookie.cookie,
          );
          // This endpoint answers "which private servers can THIS COOKIE see",
          // which is not the same question as "is the bot in its lobby". When
          // the lobby is owned by another account it is not in the list at all,
          // and Roblox returns an empty `players` array and a null `id` for the
          // entries it does return. Measured against the live fleet:
          //
          //   HTTP 200, 2 servers visible to the lobby owner's own cookie
          //     id=null      owner=prioq02        playing=0  players=[]
          //     id=ae98c5cb  owner=SwirlyBloxRbx  playing=0  players=[]
          //
          // Neither is the server the bot is actually sitting in. So the check
          // could never return true, and it restarted the bot every ten minutes
          // for as long as it had been running - taking the lobby owner, and
          // with it every inventory scan, down for ~43s in every 10 minutes.
          //
          // A check that cannot say YES must not be allowed to say NO. Each
          // path below decides whether the data it needs is even present, and
          // returns without a verdict when it is not.
          const reportedJobId = this.botService.reportedJobId(owner.id);
          const canIdentify = servers.some((s) => Boolean(s.id));
          const canSeeRosters = servers.some((s) => s.players.length > 0);

          if (reportedJobId ? !canIdentify : !canSeeRosters) {
            this.inOwnServer.delete(owner.id);
            this.lobbyCheckMisses.delete(owner.id);
            this.logger.debug(
              `Lobby check for ${owner.id} took no reading: ` +
                `${servers.length} server(s) visible, ` +
                `${reportedJobId ? "none carry a JobId" : "no rosters returned"}`,
            );
            return true;
          }

          const isBotInLobby = reportedJobId
            ? servers.some((s) => s.id === reportedJobId)
            : servers.some((s) =>
                s.players.some((p) => p.id === Number(owner.id)),
              );
          this.inOwnServer.set(owner.id, isBotInLobby);

          if (isBotInLobby) {
            this.lobbyCheckMisses.delete(owner.id);
          } else {
            // Restarting a bot is expensive - it drops the socket, so every
            // inventory scan and every leg on that lobby fails while it comes
            // back. One reading is not enough to spend that on.
            const misses = (this.lobbyCheckMisses.get(owner.id) ?? 0) + 1;
            this.lobbyCheckMisses.set(owner.id, misses);
            if (misses < LOBBY_CHECK_MISSES_BEFORE_RESTART) {
              this.logger.warn(
                `Lobby check for ${owner.id} says not in lobby ` +
                  `(${misses}/${LOBBY_CHECK_MISSES_BEFORE_RESTART}) - waiting for confirmation`,
              );
              return true;
            }
            this.lobbyCheckMisses.delete(owner.id);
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

            this.botService
              .restartBot(owner.id)
              .catch((err) =>
                this.logger.error("Lobby-check restart failed:", err),
              );
          }

          return true;
        },
      );
    } catch (error) {
      // This cycle took no reading, so drop the last one rather than keep reporting it as current
      this.inOwnServer.delete(owner.id);
      await this.socialErrorService.logError(
        error,
        { operation: "Lobby Check", botId: owner.id },
        "high",
      );
    }
  }

  /** Whether the bot was last seen in the private server it owns — null where nothing has read it. */
  isInOwnServer(botId: Bot["id"]): BotSessionState["inOwnServer"] {
    return this.inOwnServer.get(botId) ?? null;
  }

  /** Friend and blocklist sizes as of this bot's last sweep — null until both have been read. */
  listSizes(botId: Bot["id"]): BotLists | null {
    const friends = this.friendCounts.get(botId);
    const blocklist = this.blocklistCounts.get(botId);
    if (friends === undefined || blocklist === undefined) return null;

    return { blocklist, friends };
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
