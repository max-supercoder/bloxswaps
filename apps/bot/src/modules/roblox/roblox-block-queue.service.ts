import type { Bot } from "@bloxswaps/database";
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import noblox from "noblox.js";
import {
  ROBLOX_BLOCK_DURATION,
  ROBLOX_BLOCK_RATE_LIMIT,
  ROBLOX_UNBLOCK_RATE_LIMIT,
  SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED,
  UNBLOCK_SCHEDULER_INTERVAL,
} from "../../constants/bot.constants";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../../constants/webhook.constants";
import { NotificationService } from "../notification/notification.service";
import { CookieManagerService } from "../social/cookie-manager.service";
import { SocialDatabaseService } from "../social/social-database.service";
import { RobloxUnblockTask } from "../task/roblox-unblock.task";
import { TaskManagerService } from "../task/task-manager.service";
import { UserService } from "../user/user.service";

interface BlockRequest {
  userId: number;
  cookie: string;
  botId: string;
  timestamp: number;
}

type QueueType = "block" | "unblock";

// Interface for the GameSessionManager dependency (injected later, not at construction)
interface GameSessionManagerLike {
  getAllLobbyPlayers(botId: string): Promise<Array<{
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
  private blockedUsers: Map<
    number,
    { timestamp: number; botId: string; permanent?: boolean }
  > = new Map();
  private isProcessingBlocks = false;
  private isProcessingUnblocks = false;
  // Per-bot counters so each account's budget is tracked independently
  private blockCountByBot: Map<string, number> = new Map();
  private unblockCountByBot: Map<string, number> = new Map();
  private blockResetByBot: Map<string, number> = new Map();
  private unblockResetByBot: Map<string, number> = new Map();

  private delayedBlocks: Record<number, NodeJS.Timeout> = {};
  private blockQueueInterval: NodeJS.Timeout | null = null;
  private unblockQueueInterval: NodeJS.Timeout | null = null;
  private unblockSchedulerInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly userService: UserService,
    private readonly taskManager: TaskManagerService,
    private readonly notificationService: NotificationService,
    private readonly cookieManager: CookieManagerService,
    private readonly socialDatabase: SocialDatabaseService,
  ) {}

  /**
   * Set the GameSessionManager reference (avoids circular dependency at construction time)
   */
  setGameSessionManager(gsm: GameSessionManagerLike) {
    this.gameSessionManager = gsm;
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
    for (const timeout of Object.values(this.delayedBlocks)) {
      clearTimeout(timeout);
    }
    this.delayedBlocks = {};
  }

  clearDelayedBlock(robloxUserId: number) {
    const timeout = this.delayedBlocks[robloxUserId];
    if (timeout) {
      clearTimeout(timeout);
      delete this.delayedBlocks[robloxUserId];
    }
  }

  addDelayedBlock(robloxUserId: number, botId: Bot["id"]) {
    this.clearDelayedBlock(robloxUserId);
    this.delayedBlocks[robloxUserId] = setTimeout(() => {
      this.blockUser(robloxUserId, botId);
      delete this.delayedBlocks[robloxUserId];
    }, SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED * 1000);
  }

  hasDelayedBlock(robloxUserId: number) {
    return Boolean(this.delayedBlocks[robloxUserId]);
  }

  /**
   * The goal of blocking someone is to free up lobby space after a trade.
   * We ensure block preconditions are met:
   * - not an admin
   * - still in the lobby
   */
  private async checkBlockPreconditions(userId: number, botId: string) {
    const isAdmin = await this.userService.isAdmin(userId.toString());

    if (isAdmin) {
      throw new Error(`User ${userId} is an admin, skipping block`);
    }

    if (!this.gameSessionManager) {
      throw new Error("GameSessionManager not initialized");
    }

    const players = await this.gameSessionManager.getAllLobbyPlayers(botId);

    const isInGame = players?.some((player) => player.userId === userId);

    if (!isInGame) {
      throw new Error(`User ${userId} is not in the game, skipping block`);
    }
  }

  /**
   * Add a user to the block queue (with admin check)
   */
  async blockUser(userId: number, botId: string) {
    try {
      await this.checkBlockPreconditions(userId, botId);

      // Deduplicate: skip if already queued for this bot
      if (this.blockQueue.some((r) => r.userId === userId && r.botId === botId))
        return;

      const cookieInfo = await this.cookieManager.getValidCookie(botId);
      const blockRequest = {
        userId,
        cookie: cookieInfo.cookie,
        botId,
        timestamp: Date.now(),
      };

      this.blockQueue.push(blockRequest);
      this.blockedUsers.set(userId, { timestamp: Date.now(), botId });
    } catch {
      // because we know the reasons admin or not ingame, or no cookie (no surprises)
      return;
    }
  }

  /**
   * Immediately block a user on all lobby-owner bots.
   * Used for banned users and impersonators so they cannot enter any bot's game.
   */
  async blockUserOnAllBots(userId: number, permanent = false): Promise<void> {
    const isAdmin = await this.userService.isAdmin(userId.toString());
    if (isAdmin) return;

    try {
      const lobbyOwners = await this.socialDatabase.getLobbyOwners();
      for (const owner of lobbyOwners) {
        try {
          const cookieInfo = await this.cookieManager.getValidCookie(owner.id);

          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              const isBlocked = await noblox.isBlocked(
                userId,
                "apis.roblox.com",
                {
                  session: cookieInfo.cookie,
                },
              );
              if (isBlocked) break;

              await noblox.block(userId, "apis.roblox.com", {
                session: cookieInfo.cookie,
              });
              this.logger.log(
                `[RobloxBlockQueue] Immediately blocked user ${userId} on bot ${owner.id}`,
              );
              break;
            } catch (error) {
              if (attempt < 3) {
                await new Promise((resolve) =>
                  setTimeout(resolve, 1000 * attempt),
                );
              } else {
                this.logger.error(
                  `[RobloxBlockQueue] Failed to block user ${userId} on bot ${owner.id} after 3 attempts:`,
                  error,
                );
              }
            }
          }
        } catch {
          // No valid cookie for this bot, skip
        }
      }
      if (lobbyOwners.length > 0) {
        this.blockedUsers.set(userId, {
          timestamp: Date.now(),
          botId: lobbyOwners[0].id,
          permanent,
        });
      }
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
    botId: string,
    maxRetries = 3,
    permanent = false,
  ) {
    try {
      await this.checkBlockPreconditions(userId, botId);

      const cookieInfo = await this.cookieManager.getValidCookie(botId);

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const isBlocked = await noblox.isBlocked(userId, "apis.roblox.com", {
            session: cookieInfo.cookie,
          });

          if (isBlocked) {
            this.logger.log(
              `[RobloxBlockQueue] User ${userId} already blocked on bot ${botId}`,
            );
            break;
          }

          await noblox.block(userId, "apis.roblox.com", {
            session: cookieInfo.cookie,
          });

          this.logger.log(
            `[RobloxBlockQueue] Immediately blocked user ${userId} on bot ${botId}`,
          );
          break;
        } catch (error) {
          this.logger.error(
            `[RobloxBlockQueue] Attempt ${attempt}/${maxRetries} to block user ${userId} failed:`,
            error,
          );
          if (attempt < maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          } else {
            void this.notificationService.sendDiscordNotification(
              `**Impersonator Block Failed**\n` +
                `**Player ID:** ${userId}\n` +
                `**Bot ID:** ${botId}\n` +
                `**Attempts:** ${maxRetries}\n` +
                `**Error:** ${error instanceof Error ? error.message : "Unknown"}`,
              IMPERSONATION_ALERTS_WEBHOOK,
            );
          }
        }
      }

      this.blockedUsers.set(userId, {
        timestamp: Date.now(),
        botId,
        permanent,
      });
    } catch (error) {
      this.logger.error(
        `[RobloxBlockQueue] Failed to immediately block user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Add a user to the unblock queue
   */
  async unblockUser(userId: number, botId: string) {
    const cookieInfo = await this.cookieManager.getValidCookie(botId);

    const unblockRequest = {
      userId,
      cookie: cookieInfo.cookie,
      botId,
      timestamp: Date.now(),
    };

    this.unblockQueue.push(unblockRequest);
    this.blockedUsers.delete(userId);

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
        // Reset this bot's counter if the 60s window has rolled over
        if (now - (resetMap.get(botId) ?? now) >= 60000) {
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

      try {
        const isBlocked = await noblox.isBlocked(
          request.userId,
          "apis.roblox.com",
          {
            session: request.cookie,
          },
        );
        if (type === "block") {
          if (!isBlocked) {
            await noblox.block(request.userId, "apis.roblox.com", {
              session: request.cookie,
            });
          }
          const newCount = (countMap.get(request.botId) ?? 0) + 1;
          countMap.set(request.botId, newCount);
          if (!resetMap.has(request.botId)) resetMap.set(request.botId, now);
          this.logger.log(
            `[RobloxBlockQueue] Blocked user ${request.userId} via bot ${request.botId} (${newCount}/${rateLimit})`,
          );
        } else {
          if (isBlocked) {
            await noblox.unblock(request.userId, "apis.roblox.com", {
              session: request.cookie,
            });
            const newCount = (countMap.get(request.botId) ?? 0) + 1;
            countMap.set(request.botId, newCount);
            if (!resetMap.has(request.botId)) resetMap.set(request.botId, now);
            this.logger.log(
              `[RobloxBlockQueue] Unblocked user ${request.userId} via bot ${request.botId} (${newCount}/${rateLimit})`,
            );
          } else {
            this.logger.log(
              `[RobloxBlockQueue] User ${request.userId} is already unblocked, skipping`,
            );
          }
        }
      } catch (error) {
        this.logger.error(
          `[RobloxBlockQueue] Failed to ${type} user ${request.userId}:`,
          error,
        );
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
    // Process block queue every 2 seconds
    this.blockQueueInterval = setInterval(() => {
      this.processBlockQueue();
    }, 2000);

    // Process unblock queue every 2 seconds
    this.unblockQueueInterval = setInterval(() => {
      this.processUnblockQueue();
    }, 2000);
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
        botId: string;
        timestamp: number;
        permanent?: boolean;
      }> = [];
      for (const [userId, data] of this.blockedUsers.entries()) {
        if (now - data.timestamp >= ROBLOX_BLOCK_DURATION) {
          expired.push({
            userId,
            botId: data.botId,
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
        this.blockedUsers.delete(user.userId);
      }
    }, UNBLOCK_SCHEDULER_INTERVAL);
  }

  /**
   * Schedule an unblock task for a user
   */
  private scheduleUnblockTask(userId: number, botId: string): void {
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
    const sum = (map: Map<string, number>) =>
      [...map.values()].reduce((a, b) => a + b, 0);
    return {
      blockQueueLength: this.blockQueue.length,
      unblockQueueLength: this.unblockQueue.length,
      blockedUsersCount: this.blockedUsers.size,
      blockRequestCount: sum(this.blockCountByBot),
      unblockRequestCount: sum(this.unblockCountByBot),
    };
  }

  /**
   * Check if a user is currently blocked
   */
  isUserBlocked(userId: number): boolean {
    return this.blockedUsers.has(userId);
  }
}
