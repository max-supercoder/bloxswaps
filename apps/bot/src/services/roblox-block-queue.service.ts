import noblox from "noblox.js";
import { userService } from "../communication/services/user.js";
import {
  ROBLOX_BLOCK_DURATION,
  ROBLOX_BLOCK_RATE_LIMIT,
  ROBLOX_UNBLOCK_RATE_LIMIT,
  SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED,
  UNBLOCK_SCHEDULER_INTERVAL,
} from "../constants/bot.constants.js";

import { Bot } from "@bloxswaps/database";
import { sendDiscordNotification } from "../bot-management/utils/notify.js";
import { serviceFactory } from "../bot-management/socials/utils/service.factory.js";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../constants/webhook.constants.js";
import {
  gameSessionManager,
  GameSessionManager,
} from "../communication/websocket/game-session-manager.js";
import { RobloxUnblockTask } from "../tasks/roblox-unblock-task.js";
import { taskManager } from "../tasks/task-manager.js";

interface BlockRequest {
  userId: number;
  cookie: string;
  botId: string;
  timestamp: number;
}

type QueueType = "block" | "unblock";

/**
 * Service to manage Rotblox blocking and unblocking with rate limiting
 * Handles automatic unblocking after a specified duration
 */
export class RobloxBlockQueueService {
  private static instance: RobloxBlockQueueService;
  private gameSessionManager: GameSessionManager = gameSessionManager;
  private blockQueue: BlockRequest[] = [];
  private unblockQueue: BlockRequest[] = [];
  private blockedUsers: Map<number, { timestamp: number; botId: string }> = new Map();
  private isProcessingBlocks = false;
  private isProcessingUnblocks = false;
  private blockRequestCount = 0;
  private unblockRequestCount = 0;
  private lastBlockReset = Date.now();
  private lastUnblockReset = Date.now();

  #delayedBlocks: Record<number, NodeJS.Timeout> = {};

  public clearDelayedBlock(robloxUserId: number) {
    const timeout = this.#delayedBlocks[robloxUserId];
    if (timeout) {
      clearTimeout(timeout);
      delete this.#delayedBlocks[robloxUserId];
    }
  }

  public addDelayedBlock(robloxUserId: number, botId: Bot["id"]) {
    this.clearDelayedBlock(robloxUserId);
    this.#delayedBlocks[robloxUserId] = setTimeout(() => {
      this.blockUser(robloxUserId, botId);
      delete this.#delayedBlocks[robloxUserId];
    }, SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED * 1000);
  }

  public hasDelayedBlock(robloxUserId: number) {
    return Boolean(this.#delayedBlocks[robloxUserId]);
  }

  private constructor() {
    this.startQueueProcessor();
    this.startUnblockScheduler();
  }

  public static getInstance(): RobloxBlockQueueService {
    if (!RobloxBlockQueueService.instance) {
      RobloxBlockQueueService.instance = new RobloxBlockQueueService();
    }
    return RobloxBlockQueueService.instance;
  }

  /**
   * The goal of blocking someone is to free up lobby space after a trade.
   * To conserve resources and avoid unnecessary block attempts.
   * We ensure block preconditions are met
   * - not an admin (cannot block admins)
   * - already left the lobby (no need to block someone not in the game)
   */
  private async checkBlockPreconditions(userId: number, botId: string) {
    const isAdmin = await userService.isAdmin(userId.toString());

    if (isAdmin) {
      throw new Error(`User ${userId} is an admin, skipping block`);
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
  public async blockUser(userId: number, botId: string) {
    try {
      await this.checkBlockPreconditions(userId, botId);

      const cookieInfo = await serviceFactory.getService("cookieManager").getValidCookie(botId);
      const blockRequest = {
        userId,
        cookie: cookieInfo.cookie,
        botId,
        timestamp: Date.now(),
      };

      this.blockQueue.push(blockRequest);
      this.blockedUsers.set(userId, { timestamp: Date.now(), botId });
    } catch (error) {
      // because we know the reasons admin or not ingame, or no cookie (no surprises)
      return;
    }
  }

  /**
   * Immediately block a user, bypassing the queue.
   * Still auto-unblocks after ROBLOX_BLOCK_DURATION.
   */
  public async blockUserImmediately(userId: number, botId: string, maxRetries = 3) {
    try {
      await this.checkBlockPreconditions(userId, botId);

      const cookieInfo = await serviceFactory.getService("cookieManager").getValidCookie(botId);

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const isBlocked = await noblox.isBlocked(userId, "apis.roblox.com", {
            session: cookieInfo.cookie,
          });

          if (isBlocked) {
            console.log(`[RobloxBlockQueue] User ${userId} already blocked on bot ${botId}`);
            break;
          }

          await noblox.block(userId, "apis.roblox.com", {
            session: cookieInfo.cookie,
          });

          console.log(`[RobloxBlockQueue] Immediately blocked user ${userId} on bot ${botId}`);
          break;
        } catch (error) {
          console.error(
            `[RobloxBlockQueue] Attempt ${attempt}/${maxRetries} to block user ${userId} failed:`,
            error,
          );
          if (attempt < maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          } else {
            void sendDiscordNotification(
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

      this.blockedUsers.set(userId, { timestamp: Date.now(), botId });
    } catch (error) {
      console.error(`[RobloxBlockQueue] Failed to immediately block user ${userId}:`, error);
    }
  }

  /**
   * Add a user to the unblock queue
   */
  public async unblockUser(userId: number, botId: string) {
    try {
      const cookieInfo = await serviceFactory.getService("cookieManager").getValidCookie(botId);

      const unblockRequest = {
        userId,
        cookie: cookieInfo.cookie,
        botId,
        timestamp: Date.now(),
      };

      this.unblockQueue.push(unblockRequest);
      this.blockedUsers.delete(userId);

      console.log(
        `[RobloxBlockQueue] Added user ${userId} to unblock queue. Queue length: ${this.unblockQueue.length}`,
      );
    } catch (error) {
      throw error;
    }
  }

  /**
   * Generic queue processor for both block and unblock queues
   */
  private async processQueue(type: QueueType): Promise<void> {
    const isProcessing = type === "block" ? this.isProcessingBlocks : this.isProcessingUnblocks;
    const queue = type === "block" ? this.blockQueue : this.unblockQueue;
    const rateLimit = type === "block" ? ROBLOX_BLOCK_RATE_LIMIT : ROBLOX_UNBLOCK_RATE_LIMIT;
    const requestCount = type === "block" ? this.blockRequestCount : this.unblockRequestCount;
    const lastReset = type === "block" ? this.lastBlockReset : this.lastUnblockReset;

    if (isProcessing || queue.length === 0) {
      return;
    }

    // Set processing flag
    if (type === "block") {
      this.isProcessingBlocks = true;
    } else {
      this.isProcessingUnblocks = true;
    }

    try {
      // Reset counter if a minute has passed
      const now = Date.now();
      const RATE_LIMIT_RESET_INTERVAL = 60000;
      if (now - lastReset >= RATE_LIMIT_RESET_INTERVAL) {
        if (type === "block") {
          this.blockRequestCount = 0;
          this.lastBlockReset = now;
        } else {
          this.unblockRequestCount = 0;
          this.lastUnblockReset = now;
        }
      }

      // Check rate limit
      if (requestCount >= rateLimit) {
        console.log(`[RobloxBlockQueue] ${type} rate limit reached (${rateLimit}/min). Waiting...`);
        return;
      }

      const request = queue.shift();
      if (!request) {
        return;
      }

      try {
        const isBlocked = await noblox.isBlocked(request.userId, "apis.roblox.com", {
          session: request.cookie,
        });
        if (type === "block") {
          if (!isBlocked)
            await noblox.block(request.userId, "apis.roblox.com", {
              session: request.cookie,
            });
          this.blockRequestCount++;
          console.log(
            `[RobloxBlockQueue] Successfully blocked user ${request.userId} (${this.blockRequestCount}/${rateLimit})`,
          );
        } else {
          if (isBlocked) {
            await noblox.unblock(request.userId, "apis.roblox.com", {
              session: request.cookie,
            });
            this.unblockRequestCount++;
            console.log(
              `[RobloxBlockQueue] Successfully unblocked user ${request.userId} (${this.unblockRequestCount}/${rateLimit})`,
            );
          } else {
            console.log(
              `[RobloxBlockQueue] User ${request.userId} is already unblocked, skipping unblock request`,
            );
          }
        }
      } catch (error) {
        console.error(`[RobloxBlockQueue] Failed to ${type} user ${request.userId}:`, error);
      }
    } finally {
      // Clear processing flag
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
    setInterval(() => {
      this.processBlockQueue();
    }, 2000);

    // Process unblock queue every 2 seconds
    setInterval(() => {
      this.processUnblockQueue();
    }, 2000);
  }

  /**
   * Start the unblock scheduler to automatically unblock users after the specified duration
   */
  private startUnblockScheduler(): void {
    setInterval(() => {
      const now = Date.now();
      const usersToUnblock: Array<{ userId: number; botId: string; timestamp: number }> = [];

      // Find users that need to be unblocked
      for (const [userId, data] of this.blockedUsers.entries()) {
        if (now - data.timestamp >= ROBLOX_BLOCK_DURATION) {
          usersToUnblock.push({ userId, botId: data.botId, timestamp: data.timestamp });
        }
      }

      // Schedule unblock tasks for users that need to be unblocked
      for (const user of usersToUnblock) {
        this.scheduleUnblockTask(user.userId, user.botId, user.timestamp);
        this.blockedUsers.delete(user.userId);
      }
    }, UNBLOCK_SCHEDULER_INTERVAL); // Check every 30 seconds
  }

  /**
   * Schedule an unblock task for a user
   */
  private async scheduleUnblockTask(
    userId: number,
    botId: string,
    blockTimestamp: number,
  ): Promise<void> {
    // Import the task dynamically to avoid circular dependencies
    const unblockTask = new RobloxUnblockTask(botId, userId, blockTimestamp);
    taskManager.executeTask(unblockTask);
    console.log(`[RobloxBlockQueue] Scheduled unblock task for user ${userId} from bot ${botId}`);
  }

  /**
   * Get queue status for monitoring
   */
  public getQueueStatus(): {
    blockQueueLength: number;
    unblockQueueLength: number;
    blockedUsersCount: number;
    blockRequestCount: number;
    unblockRequestCount: number;
  } {
    return {
      blockQueueLength: this.blockQueue.length,
      unblockQueueLength: this.unblockQueue.length,
      blockedUsersCount: this.blockedUsers.size,
      blockRequestCount: this.blockRequestCount,
      unblockRequestCount: this.unblockRequestCount,
    };
  }

  /**
   * Check if a user is currently blocked
   */
  public isUserBlocked(userId: number): boolean {
    return this.blockedUsers.has(userId);
  }
}

export const robloxBlockQueueService = RobloxBlockQueueService.getInstance();
