import {
  ROBLOX_BLOCK_RATE_LIMIT,
  ROBLOX_UNBLOCK_RATE_LIMIT,
} from "@bloxswaps/common";
import { type Bot, BotTradeStatus } from "@bloxswaps/database";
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
import { isFirstInWindow } from "../../common/utils/discord-notification";
import {
  BLOCK_QUEUE_PROCESS_INTERVAL,
  IMPERSONATION_ALERT_WINDOW_MS,
  ROBLOX_BLOCK_DURATION,
  SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED,
  UNBLOCK_SCHEDULER_INTERVAL,
} from "../../constants/bot.constants";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../../constants/webhook.constants";
import { NotificationService } from "../notification/notification.service";
import { CookieManagerService } from "../social/cookie-manager.service";
import { RobloxUnblockTask } from "../task/roblox-unblock.task";
import { TaskManagerService } from "../task/task-manager.service";
import { UserService } from "../user/user.service";

interface BlockRequest {
  // Roblox sends the user id as a number; User.robloxUserId is a String column
  userId: number;
  cookie: string;
  botId: Bot["id"];
  timestamp: number;
}

interface ActiveBlockState {
  timestamp: number;
  permanent?: boolean;
}

type QueueType = "block" | "unblock";

// Roblox meters block/unblock per account over a rolling minute
const RATE_LIMIT_WINDOW_MS = 60_000;

// Interface for the GameSessionManager dependency (injected later, not at construction)
interface GameSessionManagerLike {
  getAllLobbyPlayers(botId: Bot["id"]): Promise<Array<{
    userId: number;
    displayName: string;
    username: string;
  }> | null>;
}

/**
 * Service to manage Roblox blocking and unblocking with rate limiting
 * Handles automatic unblocking after a specified duration
 */
@Injectable()
export class RobloxBlockQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RobloxBlockQueueService.name);

  private gameSessionManager: GameSessionManagerLike | null = null;
  private blockQueue: BlockRequest[] = [];
  private unblockQueue: BlockRequest[] = [];
  private blockedUsersByBot: Map<Bot["id"], Map<number, ActiveBlockState>> =
    new Map();
  private pendingBlocks = new Set<string>();
  private pendingUnblocks = new Set<string>();
  private isProcessingBlocks = false;
  private isProcessingUnblocks = false;
  // Per-bot counters so each account's budget is tracked independently
  private blockCountByBot: Map<Bot["id"], number> = new Map();
  private unblockCountByBot: Map<Bot["id"], number> = new Map();
  private blockResetByBot: Map<Bot["id"], number> = new Map();
  private unblockResetByBot: Map<Bot["id"], number> = new Map();
  // `${type}:${botId}` -> epoch ms until which Roblox told us (via x-ratelimit-reset) to back off.
  private rateLimitedUntil: Map<string, number> = new Map();

  private delayedBlocksByBot: Map<Bot["id"], Map<number, NodeJS.Timeout>> =
    new Map();
  private blockQueueInterval: NodeJS.Timeout | null = null;
  private unblockQueueInterval: NodeJS.Timeout | null = null;
  private unblockSchedulerInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly userService: UserService,
    private readonly taskManager: TaskManagerService,
    private readonly notificationService: NotificationService,
    private readonly cookieManager: CookieManagerService,
    private readonly prisma: PrismaService,
    private readonly roblox: RobloxClient,
  ) {}

  /**
   * Set the GameSessionManager reference (avoids circular dependency at construction time)
   */
  setGameSessionManager(gsm: GameSessionManagerLike) {
    this.gameSessionManager = gsm;
  }

  private getBlockKey(userId: number, botId: Bot["id"]): string {
    return `${botId}:${userId}`;
  }

  private getOrCreateBotMap<T>(
    store: Map<Bot["id"], Map<number, T>>,
    botId: Bot["id"],
  ): Map<number, T> {
    const existing = store.get(botId);
    if (existing) return existing;

    const created = new Map<number, T>();
    store.set(botId, created);
    return created;
  }

  private setBlockedUser(
    userId: number,
    botId: Bot["id"],
    data: ActiveBlockState,
  ): void {
    this.getOrCreateBotMap(this.blockedUsersByBot, botId).set(userId, data);
  }

  private clearBlockedUser(userId: number, botId: Bot["id"]): void {
    const blockedUsers = this.blockedUsersByBot.get(botId);
    if (!blockedUsers) return;

    blockedUsers.delete(userId);
    if (blockedUsers.size === 0) this.blockedUsersByBot.delete(botId);
  }

  private removeQueuedBlockRequest(userId: number, botId: Bot["id"]): void {
    this.pendingBlocks.delete(this.getBlockKey(userId, botId));
    this.blockQueue = this.blockQueue.filter((request) => {
      return !(request.userId === userId && request.botId === botId);
    });
  }

  private removeQueuedUnblockRequest(userId: number, botId: Bot["id"]): void {
    this.pendingUnblocks.delete(this.getBlockKey(userId, botId));
    this.unblockQueue = this.unblockQueue.filter((request) => {
      return !(request.userId === userId && request.botId === botId);
    });
  }

  onModuleInit() {
    this.startQueueProcessor();
    this.startUnblockScheduler();
  }

  onModuleDestroy() {
    if (this.blockQueueInterval) {
      clearInterval(this.blockQueueInterval);
      this.blockQueueInterval = null;
    }
    if (this.unblockQueueInterval) {
      clearInterval(this.unblockQueueInterval);
      this.unblockQueueInterval = null;
    }
    if (this.unblockSchedulerInterval) {
      clearInterval(this.unblockSchedulerInterval);
      this.unblockSchedulerInterval = null;
    }
    // Clear all delayed blocks
    for (const delayedBlocks of this.delayedBlocksByBot.values()) {
      for (const timeout of delayedBlocks.values()) {
        clearTimeout(timeout);
      }
    }
    this.delayedBlocksByBot.clear();
    this.pendingBlocks.clear();
    this.pendingUnblocks.clear();
    this.blockedUsersByBot.clear();
  }

  clearDelayedBlock(robloxUserId: number, botId: Bot["id"]) {
    const delayedBlocks = this.delayedBlocksByBot.get(botId);
    const timeout = delayedBlocks?.get(robloxUserId);
    if (timeout) {
      clearTimeout(timeout);
      delayedBlocks?.delete(robloxUserId);
      if (delayedBlocks && delayedBlocks.size === 0)
        this.delayedBlocksByBot.delete(botId);
    }
  }

  addDelayedBlock(robloxUserId: number, botId: Bot["id"]) {
    this.clearDelayedBlock(robloxUserId, botId);
    const delayedBlocks = this.getOrCreateBotMap(
      this.delayedBlocksByBot,
      botId,
    );
    delayedBlocks.set(
      robloxUserId,
      setTimeout(() => {
        void this.blockUserImmediately(robloxUserId, botId);
        delayedBlocks.delete(robloxUserId);
        if (delayedBlocks.size === 0) this.delayedBlocksByBot.delete(botId);
      }, SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED * 1000),
    );
  }

  hasDelayedBlock(robloxUserId: number, botId: Bot["id"]) {
    return Boolean(this.delayedBlocksByBot.get(botId)?.has(robloxUserId));
  }

  hasPendingBlock(userId: number, botId: Bot["id"]): boolean {
    return this.pendingBlocks.has(this.getBlockKey(userId, botId));
  }

  /**
   * Blocking frees lobby space after a trade, so it is skipped for an admin, for a user still owed
   * legs on other bots (a block kicks them out of the server, which stranded the trade), and for a
   * user who already left. Those are expected and return false.
   *
   * A database or session failure is NOT expected and throws — swallowing it would make a broken
   * database look exactly like "this user is not eligible", and the block would vanish silently.
   *
   * Bans and impersonators set skipActiveTradeCheck — they come out even mid-trade.
   */
  private async canBlock(
    userId: number,
    botId: Bot["id"],
    { skipActiveTradeCheck = false }: { skipActiveTradeCheck?: boolean } = {},
  ): Promise<boolean> {
    if (!this.gameSessionManager)
      throw new Error("GameSessionManager not initialized");

    if (await this.userService.isAdmin(userId.toString())) return false;

    if (!skipActiveTradeCheck) {
      const inProgressLegs = await this.prisma.botTrade.count({
        where: {
          status: BotTradeStatus.IN_PROGRESS,
          trade: { user: { robloxUserId: userId.toString() } },
        },
      });

      if (inProgressLegs > 0) return false;
    }

    const players = await this.gameSessionManager.getAllLobbyPlayers(botId);

    return Boolean(players?.some((player) => player.userId === userId));
  }

  /**
   * Queue a user to be blocked. Eligibility is NOT decided here — the request can wait a minute for
   * rate-limit budget, and the user may start a leg on another bot in that time — so processQueue
   * re-checks it at the moment the block would land.
   */
  async blockUser(userId: number, botId: Bot["id"]) {
    const blockKey = this.getBlockKey(userId, botId);
    if (
      this.isUserBlocked(userId, botId) ||
      this.hasPendingBlock(userId, botId)
    )
      return;

    const cookieInfo = await this.cookieManager.getValidCookie(botId);

    this.blockQueue.push({
      userId,
      cookie: cookieInfo.cookie,
      botId,
      timestamp: Date.now(),
    });
    this.pendingBlocks.add(blockKey);
  }

  /**
   * Immediately block a user on all lobby-owner bots.
   * Used for banned users and impersonators so they cannot enter any bot's game.
   *
   * Deliberately resolves rather than throwing when every owner fails: partial failure across ~69
   * bots is the normal case (one parked emulator, one dead cookie), so an aggregate throw would make
   * routine noise indistinguishable from an incident, and all three callers are fire-and-forget.
   * The failure signal is the per-owner error log plus the single page below.
   */
  async blockUserOnAllBots(
    userId: number,
    permanent = false,
    isImpersonator = false,
  ): Promise<void> {
    const isAdmin = await this.userService.isAdmin(userId.toString());
    if (isAdmin) return;

    try {
      // Disabled bots are parked, not broken — paging for them is noise, not signal.
      const lobbyOwners = await this.prisma.bot.findMany({
        where: { lobbyOwner: true, enabled: true },
      });
      const failed: Bot["name"][] = [];
      let lastFailure: unknown;

      for (const owner of lobbyOwners) {
        let blocked = false;
        let failure: unknown;
        try {
          const cookieInfo = await this.cookieManager.getValidCookie(owner.id);

          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              const isBlocked = await this.roblox.isBlocked(
                userId,
                cookieInfo.cookie,
              );
              if (isBlocked) {
                blocked = true;
                break;
              }

              await this.roblox.block(userId, cookieInfo.cookie);
              this.logger.log(
                `[RobloxBlockQueue] Immediately blocked user ${userId} on bot ${owner.id}`,
              );
              blocked = true;
              break;
            } catch (error) {
              failure = error;
              if (attempt < 3)
                await new Promise((resolve) =>
                  setTimeout(resolve, 1000 * attempt),
                );
            }
          }
        } catch (error) {
          // getValidCookie throwing here used to be swallowed as "skip". It is the exact shape of
          // the outage that left impersonators resident in lobbies for weeks with no signal.
          failure = error;
        }

        if (!blocked) {
          this.logger.error(
            `[RobloxBlockQueue] Could not block user ${userId} on bot ${owner.id}:`,
            failure,
          );
          failed.push(owner.name);
          lastFailure = failure;
          continue;
        }

        this.removeQueuedBlockRequest(userId, owner.id);
        this.removeQueuedUnblockRequest(userId, owner.id);
        this.setBlockedUser(userId, owner.id, {
          timestamp: Date.now(),
          permanent,
        });
      }

      // One page for the whole operation. This loop spans the entire fleet, so alerting per owner
      // turned a single sighting into one message per lobby-owner bot.
      if (
        isImpersonator &&
        failed.length > 0 &&
        isFirstInWindow(
          `impersonator-block-failed:all:${userId}`,
          IMPERSONATION_ALERT_WINDOW_MS,
        )
      )
        this.notificationService.queueDiscordNotification(
          `**Impersonator Block Failed**\n` +
            `**Player ID:** ${userId}\n` +
            `**Failed on:** ${failed.length}/${lobbyOwners.length} bots\n` +
            `**Bots:** ${failed.slice(0, 10).join(", ")}${failed.length > 10 ? ", …" : ""}\n` +
            `**Error:** ${lastFailure instanceof Error ? lastFailure.message : "Unknown"}`,
          IMPERSONATION_ALERTS_WEBHOOK,
        );
    } catch (error) {
      this.logger.error(
        `[RobloxBlockQueue] Failed to cross-bot block user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Immediately block a user, bypassing the queue.
   * Still auto-unblocks after ROBLOX_BLOCK_DURATION.
   */
  async blockUserImmediately(
    userId: number,
    botId: Bot["id"],
    options: {
      maxRetries?: number;
      permanent?: boolean;
      isImpersonator?: boolean;
    } = {},
  ) {
    const {
      maxRetries = 3,
      permanent = false,
      isImpersonator = false,
    } = options;
    this.removeQueuedBlockRequest(userId, botId);
    this.removeQueuedUnblockRequest(userId, botId);

    // The catch below is the terminal handler for this fire-and-forget path, so it must only ever see
    // a real failure — an expected skip returns before it and never reaches the error log.
    try {
      const eligible = await this.canBlock(userId, botId, {
        skipActiveTradeCheck: permanent || isImpersonator,
      });
      if (!eligible) return;

      const cookieInfo = await this.cookieManager.getValidCookie(botId);

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const isBlocked = await this.roblox.isBlocked(
            userId,
            cookieInfo.cookie,
          );

          if (isBlocked) {
            this.logger.log(
              `[RobloxBlockQueue] User ${userId} already blocked on bot ${botId}`,
            );
            break;
          }

          await this.roblox.block(userId, cookieInfo.cookie);

          this.logger.log(
            `[RobloxBlockQueue] Immediately blocked user ${userId} on bot ${botId}`,
          );
          break;
        } catch (error) {
          this.logger.error(
            `[RobloxBlockQueue] Attempt ${attempt}/${maxRetries} to block user ${userId} failed:`,
            error,
          );
          if (attempt === maxRetries) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
        }
      }

      // Reached only by a break — the loop throws on its last attempt rather than falling through.
      this.setBlockedUser(userId, botId, {
        timestamp: Date.now(),
        permanent,
      });
    } catch (error) {
      this.logger.error(
        `[RobloxBlockQueue] Failed to immediately block user ${userId}:`,
        error,
      );
      // Alerts from the outer catch, not the retry loop — getValidCookie throws before the loop is
      // ever entered, which is how a fleet-wide cookie outage produced no block-failure page at all.
      if (
        isImpersonator &&
        isFirstInWindow(
          `impersonator-block-failed:${botId}:${userId}`,
          IMPERSONATION_ALERT_WINDOW_MS,
        )
      )
        this.notificationService.queueDiscordNotification(
          `**Impersonator Block Failed**\n` +
            `**Player ID:** ${userId}\n` +
            `**Bot ID:** ${botId}\n` +
            `**Error:** ${error instanceof Error ? error.message : "Unknown"}`,
          IMPERSONATION_ALERTS_WEBHOOK,
        );
    }
  }

  /**
   * Add a user to the unblock queue
   */
  async unblockUser(userId: number, botId: Bot["id"]) {
    const unblockKey = this.getBlockKey(userId, botId);
    if (this.pendingUnblocks.has(unblockKey)) return;

    const cookieInfo = await this.cookieManager.getValidCookie(botId);

    const unblockRequest = {
      userId,
      cookie: cookieInfo.cookie,
      botId,
      timestamp: Date.now(),
    };

    this.unblockQueue.push(unblockRequest);
    this.pendingUnblocks.add(unblockKey);

    this.logger.log(
      `[RobloxBlockQueue] Added user ${userId} to unblock queue. Queue length: ${this.unblockQueue.length}`,
    );
  }

  /**
   * Generic queue processor for both block and unblock queues.
   * Rate limiting is tracked per botId so each account's independent budget is respected.
   */
  private async processQueue(type: QueueType): Promise<void> {
    const isProcessing =
      type === "block" ? this.isProcessingBlocks : this.isProcessingUnblocks;
    const queue = type === "block" ? this.blockQueue : this.unblockQueue;

    if (isProcessing || queue.length === 0) return;

    if (type === "block") {
      this.isProcessingBlocks = true;
    } else {
      this.isProcessingUnblocks = true;
    }

    try {
      const rateLimit =
        type === "block" ? ROBLOX_BLOCK_RATE_LIMIT : ROBLOX_UNBLOCK_RATE_LIMIT;
      const countMap =
        type === "block" ? this.blockCountByBot : this.unblockCountByBot;
      const resetMap =
        type === "block" ? this.blockResetByBot : this.unblockResetByBot;
      const now = Date.now();

      // Find the first queued request whose bot still has budget in the current window
      let requestIdx = -1;
      for (let i = 0; i < queue.length; i++) {
        const { botId } = queue[i];
        // Roblox already 429'd this bot — wait out the x-ratelimit-reset it gave us.
        if ((this.rateLimitedUntil.get(`${type}:${botId}`) ?? 0) > now)
          continue;
        // Reset this bot's counter if the 60s window has rolled over
        if (now - (resetMap.get(botId) ?? now) >= RATE_LIMIT_WINDOW_MS) {
          countMap.set(botId, 0);
          resetMap.set(botId, now);
        }
        if ((countMap.get(botId) ?? 0) < rateLimit) {
          requestIdx = i;
          break;
        }
      }

      if (requestIdx === -1) {
        this.logger.log(
          `[RobloxBlockQueue] All bots at ${type} rate limit (${rateLimit}/60s). Waiting...`,
        );
        return;
      }

      const request = queue.splice(requestIdx, 1)[0];
      const requestKey = this.getBlockKey(request.userId, request.botId);

      // A block kicks the user out of the bot's server, and at 3 blocks/60s per bot this request can
      // sit here for a minute — long enough for them to start a leg on another bot. Eligibility is
      // therefore decided HERE, when the block would actually land, not when it was queued. Before
      // the budget reservation below, so a dropped request doesn't spend Roblox quota.
      if (type === "block") {
        const eligible = await this.canBlock(
          request.userId,
          request.botId,
        ).catch((error: unknown) => {
          // Not "ineligible" — we don't know. Requeue (keeping the pending key) rather than drop it.
          queue.push(request);
          this.logger.error(
            `[RobloxBlockQueue] Eligibility check failed for user ${request.userId}, requeued:`,
            error,
          );
          return null;
        });
        if (eligible === null) return;
        if (!eligible) {
          this.pendingBlocks.delete(requestKey);
          return;
        }
      }

      // Reserve budget before the call — a failed request still spends quota, so counting only successes re-dequeues 429s forever.
      const usedCount = (countMap.get(request.botId) ?? 0) + 1;
      countMap.set(request.botId, usedCount);
      if (!resetMap.has(request.botId)) resetMap.set(request.botId, now);

      let rateLimited = false;
      try {
        const isBlocked = await this.roblox.isBlocked(
          request.userId,
          request.cookie,
        );
        if (type === "block") {
          if (!isBlocked) {
            await this.roblox.block(request.userId, request.cookie);
          }
          this.setBlockedUser(request.userId, request.botId, {
            timestamp: Date.now(),
          });
          this.logger.log(
            `[RobloxBlockQueue] Blocked user ${request.userId} via bot ${request.botId} (${usedCount}/${rateLimit})`,
          );
        } else {
          if (isBlocked) {
            await this.roblox.unblock(request.userId, request.cookie);
            this.logger.log(
              `[RobloxBlockQueue] Unblocked user ${request.userId} via bot ${request.botId} (${usedCount}/${rateLimit})`,
            );
          } else {
            this.logger.log(
              `[RobloxBlockQueue] User ${request.userId} is already unblocked, skipping`,
            );
          }
          this.clearBlockedUser(request.userId, request.botId);
        }
      } catch (error) {
        rateLimited = error instanceof RobloxApiError && isRateLimited(error);
        if (rateLimited) {
          const backoffMs = rateLimitResetMs(error as RobloxApiError);
          this.rateLimitedUntil.set(
            `${type}:${request.botId}`,
            Date.now() + backoffMs,
          );
          // Requeue for retry once the backoff clears; the scan skips this bot until then.
          queue.push(request);
          this.logger.warn(
            `[RobloxBlockQueue] Roblox rate limited ${type} for bot ${request.botId}; requeued, backing off ${backoffMs / 1000}s per x-ratelimit-reset`,
          );
        }
        this.logger.error(
          `[RobloxBlockQueue] Failed to ${type} user ${request.userId}:`,
          error,
        );
      } finally {
        // A requeued (rate-limited) request keeps its pending key so it isn't enqueued twice.
        if (!rateLimited) {
          if (type === "block") {
            this.pendingBlocks.delete(requestKey);
          } else {
            this.pendingUnblocks.delete(requestKey);
          }
        }
      }
    } finally {
      if (type === "block") {
        this.isProcessingBlocks = false;
      } else {
        this.isProcessingUnblocks = false;
      }
    }
  }

  /**
   * Process the block queue with rate limiting
   */
  private async processBlockQueue(): Promise<void> {
    await this.processQueue("block");
  }

  /**
   * Process the unblock queue with rate limiting
   */
  private async processUnblockQueue(): Promise<void> {
    await this.processQueue("unblock");
  }

  /**
   * Start the queue processor
   */
  private startQueueProcessor(): void {
    // Process block queue frequently for faster lobby cleanup
    this.blockQueueInterval = setInterval(() => {
      void this.processBlockQueue();
    }, BLOCK_QUEUE_PROCESS_INTERVAL);

    // Process unblock queue at the same cadence
    this.unblockQueueInterval = setInterval(() => {
      void this.processUnblockQueue();
    }, BLOCK_QUEUE_PROCESS_INTERVAL);
  }

  /**
   * Start the unblock scheduler to automatically unblock users after the specified duration.
   * Banned users are never auto-unblocked.
   */
  private startUnblockScheduler(): void {
    this.unblockSchedulerInterval = setInterval(async () => {
      const now = Date.now();

      // Collect all users whose block duration has elapsed
      const expired: Array<{
        userId: number;
        botId: Bot["id"];
        timestamp: number;
        permanent?: boolean;
      }> = [];
      for (const [botId, blockedUsers] of this.blockedUsersByBot.entries()) {
        for (const [userId, data] of blockedUsers.entries()) {
          if (this.pendingUnblocks.has(this.getBlockKey(userId, botId)))
            continue;

          if (now - data.timestamp < ROBLOX_BLOCK_DURATION) continue;

          expired.push({
            userId,
            botId,
            timestamp: data.timestamp,
            permanent: data.permanent,
          });
        }
      }

      if (expired.length === 0) return;

      // Single query to find which of these users are banned
      const bannedIds = await this.userService.getBannedUserIds(
        expired.map((u) => String(u.userId)),
      );

      for (const user of expired) {
        if (bannedIds.has(String(user.userId))) continue; // never auto-unblock banned users
        if (user.permanent) continue; // never auto-unblock permanent blocks (impersonators)
        this.scheduleUnblockTask(user.userId, user.botId);
      }
    }, UNBLOCK_SCHEDULER_INTERVAL);
  }

  /**
   * Schedule an unblock task for a user
   */
  private scheduleUnblockTask(userId: number, botId: Bot["id"]): void {
    const unblockTask = new RobloxUnblockTask(
      botId,
      userId,
      this,
      this.cookieManager,
    );
    this.taskManager.executeTask(unblockTask);
    this.logger.log(
      `[RobloxBlockQueue] Scheduled unblock task for user ${userId} from bot ${botId}`,
    );
  }

  /**
   * Get queue status for monitoring
   */
  getQueueStatus(): {
    blockQueueLength: number;
    unblockQueueLength: number;
    blockedUsersCount: number;
    blockRequestCount: number;
    unblockRequestCount: number;
  } {
    const sum = (map: Map<Bot["id"], number>) =>
      [...map.values()].reduce((a, b) => a + b, 0);
    return {
      blockQueueLength: this.blockQueue.length,
      unblockQueueLength: this.unblockQueue.length,
      blockedUsersCount: [...this.blockedUsersByBot.values()].reduce(
        (count, blockedUsers) => {
          return count + blockedUsers.size;
        },
        0,
      ),
      blockRequestCount: sum(this.blockCountByBot),
      unblockRequestCount: sum(this.unblockCountByBot),
    };
  }

  /**
   * Check if a user is currently blocked
   */
  isUserBlocked(userId: number, botId: Bot["id"]): boolean {
    return Boolean(this.blockedUsersByBot.get(botId)?.has(userId));
  }
}
