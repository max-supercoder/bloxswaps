/**
 * User Blocking Service
 * Manages all blocking operations, recovery logic, and user tracking
 */

import noblox from 'noblox.js';
import type { BlockedUserInfo, OperationErrorResult } from '../types/index.js';
import { SOCIALS_CONFIG, ERROR_MESSAGES, DEFAULTS } from '../constants/index.js';
import { NotificationService, RetryService } from '../utils/index.js';
import type { CookieManager } from './cookie.manager.js';

/**
 * Service for managing user blocking/unblocking operations with recovery
 */
export class UserBlockingService {
  private pendingUnblocks = new Map<string, BlockedUserInfo>();
  private permanentlyBlockedUsers = new Set<string>();
  private unblockRetryQueue = new Map<string, NodeJS.Timeout>();
  private recoveryServiceTimer: NodeJS.Timeout | null = null;
  private readonly notificationService = NotificationService.getInstance();

  constructor(private readonly cookieManager: CookieManager) {}

  /**
   * Schedule a retry for a failed unblock operation
   * @param userKey Unique key for the user-bot combination
   * @param userInfo Information about the blocked user
   */
  private scheduleUnblockRetry(userKey: string, userInfo: BlockedUserInfo): void {
    this.clearUnblockRetry(userKey);

    const delay = Math.min(
      DEFAULTS.baseUnblockDelay * Math.pow(2, userInfo.unblockAttempts),
      SOCIALS_CONFIG.retry.maxDelay
    );

    const timer = setTimeout(async () => {
      await this.retryUnblockOperation(userKey, userInfo);
    }, delay);

    this.unblockRetryQueue.set(userKey, timer);
  }

  /**
   * Clear a scheduled unblock retry
   * @param userKey Unique key for the user-bot combination
   */
  private clearUnblockRetry(userKey: string): void {
    const timer = this.unblockRetryQueue.get(userKey);
    if (timer) {
      clearTimeout(timer);
      this.unblockRetryQueue.delete(userKey);
    }
  }

  /**
   * Retry an unblock operation for a user who got stuck in blocked state
   * @param userKey Unique key for the user-bot combination
   * @param userInfo Information about the blocked user
   */
  private async retryUnblockOperation(userKey: string, userInfo: BlockedUserInfo): Promise<void> {
    if (userInfo.shouldRemainBlocked || this.permanentlyBlockedUsers.has(userInfo.robloxUserId)) {
      this.pendingUnblocks.delete(userKey);
      return;
    }

    if (userInfo.unblockAttempts >= DEFAULTS.maxUnblockRetries) {
      console.error(
        `Max unblock retries exceeded for user ${userInfo.robloxUserId} on bot ${userInfo.botId}`
      );

      await this.notificationService.sendAlertNotification(
        `STUCK BLOCKED USER: User ${userInfo.robloxUserId} remains blocked on bot ${userInfo.botId} after ${DEFAULTS.maxUnblockRetries} retry attempts. Manual intervention required.`
      );

      this.pendingUnblocks.delete(userKey);
      return;
    }

    try {
      const success = await this.cookieManager.executeWithCookieRetry(userInfo.botId, async (cookie) => {
        const userId = Number(userInfo.robloxUserId);
        const session = { session: cookie.cookie };
        await noblox.unblock(userId, 'apis.roblox.com', session);
        return true;
      });

      if (success) {
        this.pendingUnblocks.delete(userKey);
        console.log(
          `Successfully unblocked stuck user ${userInfo.robloxUserId} on bot ${userInfo.botId} after ${userInfo.unblockAttempts + 1} attempts`
        );
      } else {
        throw new Error('Unblock operation failed');
      }
    } catch (error) {
      userInfo.unblockAttempts++;
      userInfo.lastUnblockAttempt = new Date();

      console.warn(
        `Unblock retry ${userInfo.unblockAttempts}/${DEFAULTS.maxUnblockRetries} failed for user ${userInfo.robloxUserId} on bot ${userInfo.botId}:`,
        error
      );

      this.scheduleUnblockRetry(userKey, userInfo);
    }
  }

  /**
   * Handle errors that occur during block/unblock operations
   * @param error The error that occurred
   * @param operationType Type of operation (BLOCK or UNBLOCK)
   * @returns Error handling result
   */
  private handleOperationError(error: any, operationType: 'BLOCK' | 'UNBLOCK'): OperationErrorResult {
    const isTimeout = error instanceof Error && error.message === ERROR_MESSAGES.operationTimeout;
    const errorMsg = error instanceof Error ? error.message : String(error);

    if (isTimeout) {
      return { shouldReturn: false, success: false, isTimeout: true };
    }

    if (operationType === 'BLOCK' && errorMsg.includes(ERROR_MESSAGES.alreadyBlocked)) {
      return { shouldReturn: true, success: true, isTimeout: false };
    }

    if (operationType === 'UNBLOCK' && errorMsg.includes(ERROR_MESSAGES.notBlocked)) {
      return { shouldReturn: true, success: true, isTimeout: false };
    }

    if (RetryService.isNetworkError(error)) {
      return { shouldReturn: false, success: false, isTimeout: false };
    }

    throw error;
  }

  /**
   * Execute a single operation (block/unblock) with retry logic
   * @param operation The operation to execute
   * @param operationType Type of operation
   * @returns True if successful
   */
  private async executeOperationWithRetry(
    operation: () => Promise<void>,
    operationType: 'BLOCK' | 'UNBLOCK'
  ): Promise<boolean> {
    for (let attempt = 1; attempt <= SOCIALS_CONFIG.retry.maxAttempts; attempt++) {
      try {
        await RetryService.withTimeout(operation, SOCIALS_CONFIG.timeouts.operation);
        return true;
      } catch (error) {
        const result = this.handleOperationError(error, operationType);

        if (result.shouldReturn) {
          return result.success;
        }

        if (attempt < SOCIALS_CONFIG.retry.maxAttempts) {
          const delay = result.isTimeout ? 1000 : 1000 * Math.pow(2, attempt - 1);
          await RetryService.delay(delay);
        } else {
          return false;
        }
      }
    }
    return false;
  }

  /**
   * Execute kick operation with proper tracking
   * @param botId Bot ID to perform the kick operation
   * @param targetUserId User ID to kick from the game
   * @returns True if successful
   */
  async executeKickOperation(botId: string, targetUserId: string): Promise<boolean> {
    const handleKickError = async (error: any): Promise<void> => {
      await this.notificationService.sendNotification(`❌ Kick failed - User: ${targetUserId}, Bot: ${botId}`);
      console.error(`💥 Kick operation failed for user ${targetUserId}:`, {
        error: error instanceof Error ? error.message : String(error),
        code: (error as any)?.code,
      });
    };

    try {
      const success = await this.cookieManager.executeWithCookieRetry(botId, async (cookie) => {
        const userId = Number(targetUserId);
        const session = { session: cookie.cookie };

        const blockSuccess = await this.executeOperationWithRetry(
          () => noblox.block(userId, 'apis.roblox.com', session),
          'BLOCK'
        );

        await RetryService.delay(SOCIALS_CONFIG.retry.operationDelay);

        const unblockSuccess = await this.executeOperationWithRetry(
          () => noblox.unblock(userId, 'apis.roblox.com', session),
          'UNBLOCK'
        );

        const userKey = `${botId}-${targetUserId}`;

        if (!blockSuccess || !unblockSuccess) {
          const userInfo: BlockedUserInfo = {
            robloxUserId: targetUserId,
            botId,
            blockedAt: new Date(),
            reason: 'KICK_OPERATION',
            unblockAttempts: 0,
            shouldRemainBlocked: false,
          };

          if (blockSuccess && !unblockSuccess) {
            this.pendingUnblocks.set(userKey, userInfo);
            this.scheduleUnblockRetry(userKey, userInfo);
          }
        } else {
          this.pendingUnblocks.delete(userKey);
          this.clearUnblockRetry(userKey);
        }

        return true;
      });

      return success === true;
    } catch (error) {
      await handleKickError(error);
      return false;
    }
  }

  // Public methods for external access
  addPermanentlyBlockedUser(robloxUserId: string, robloxUsername?: string): void {
    this.permanentlyBlockedUsers.add(robloxUserId);
    console.log(
      `Added user ${robloxUserId}${robloxUsername ? ` (${robloxUsername})` : ''} to permanent block list`
    );
  }

  removePermanentlyBlockedUser(robloxUserId: string): void {
    this.permanentlyBlockedUsers.delete(robloxUserId);
    console.log(`Removed user ${robloxUserId} from permanent block list`);
  }

  isPermanentlyBlocked(robloxUserId: string): boolean {
    return this.permanentlyBlockedUsers.has(robloxUserId);
  }

  getPendingUnblocks(): BlockedUserInfo[] {
    return Array.from(this.pendingUnblocks.values());
  }

  getPermanentlyBlockedUsers(): string[] {
    return Array.from(this.permanentlyBlockedUsers);
  }

  async manualRetryUnblock(robloxUserId: string, botId: string): Promise<boolean> {
    const userKey = `${botId}-${robloxUserId}`;
    const userInfo = this.pendingUnblocks.get(userKey);

    if (!userInfo) {
      console.warn(`No pending unblock found for user ${robloxUserId} on bot ${botId}`);
      return false;
    }

    try {
      await this.retryUnblockOperation(userKey, userInfo);
      return true;
    } catch (error) {
      console.error(`Manual retry unblock failed for user ${robloxUserId} on bot ${botId}:`, error);
      return false;
    }
  }

  forceUnblockUser(robloxUserId: string, botId?: string): void {
    if (botId) {
      const userKey = `${botId}-${robloxUserId}`;
      this.pendingUnblocks.delete(userKey);
      this.clearUnblockRetry(userKey);
      console.log(`Force unblocked user ${robloxUserId} from bot ${botId}`);
    } else {
      const keysToRemove: string[] = [];
      for (const [key, userInfo] of this.pendingUnblocks.entries()) {
        if (userInfo.robloxUserId === robloxUserId) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach((key) => {
        this.pendingUnblocks.delete(key);
        this.clearUnblockRetry(key);
      });

      console.log(`Force unblocked user ${robloxUserId} from ${keysToRemove.length} bots`);
    }
  }

  async runRecoveryService(): Promise<void> {
    try {
      const pendingUsers = this.getPendingUnblocks();

      if (pendingUsers.length === 0) {
        return;
      }

      console.log(`Recovery service: Found ${pendingUsers.length} users pending unblock`);

      for (const userInfo of pendingUsers) {
        const userKey = `${userInfo.botId}-${userInfo.robloxUserId}`;

        if (userInfo.shouldRemainBlocked || this.isPermanentlyBlocked(userInfo.robloxUserId)) {
          this.pendingUnblocks.delete(userKey);
          this.clearUnblockRetry(userKey);
          continue;
        }

        const timePending = Date.now() - userInfo.blockedAt.getTime();

        if (timePending > DEFAULTS.oneHourMs && userInfo.unblockAttempts >= DEFAULTS.maxUnblockRetries) {
          await this.notificationService.sendWarningNotification(
            `RECOVERY ALERT: User ${userInfo.robloxUserId} has been stuck blocked on bot ${userInfo.botId} for over 1 hour with ${userInfo.unblockAttempts} failed attempts.`
          );
        }
      }

      console.log(`Recovery service: Completed check for ${pendingUsers.length} users`);
    } catch (error) {
      console.error('Recovery service error:', error);
    }
  }

  startRecoveryService(): void {
    if (this.recoveryServiceTimer) {
      console.warn('Recovery service is already running');
      return;
    }

    console.log('Starting blocked user recovery service...');
    this.runRecoveryService();

    this.recoveryServiceTimer = setInterval(() => {
      this.runRecoveryService();
    }, SOCIALS_CONFIG.intervals.recoveryService);

    console.log(`Recovery service started with ${SOCIALS_CONFIG.intervals.recoveryService / 1000}s interval`);
  }

  stopRecoveryService(): void {
    if (this.recoveryServiceTimer) {
      clearInterval(this.recoveryServiceTimer);
      this.recoveryServiceTimer = null;
      console.log('Recovery service stopped');
    }
  }

  getRecoveryServiceStatus() {
    return {
      running: this.recoveryServiceTimer !== null,
      pendingCount: this.pendingUnblocks.size,
      permanentlyBlockedCount: this.permanentlyBlockedUsers.size,
    };
  }
}
