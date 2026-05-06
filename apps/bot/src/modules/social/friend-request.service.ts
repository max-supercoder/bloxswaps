import { forwardRef, Inject, Injectable, Logger } from "@nestjs/common";
import noblox from "noblox.js";
import { IMPERSONATION_ALERTS_WEBHOOK } from "../../constants/webhook.constants";
import { NotificationService } from "../notification/notification.service";
import { RobloxBlockQueueService } from "../roblox/roblox-block-queue.service";
import { TradeService } from "../trade/trade.service";
import { UserService } from "../user/user.service";
import { checkImpersonation } from "../websocket/utils/impersonation-detection";
import { ConcurrencyManagerService } from "./concurrency-manager.service";
import { SOCIALS_CONFIG } from "./constants/social.constants";
import { CookieManagerService } from "./cookie-manager.service";
import { RetryService } from "./retry.service";
import { SocialNotificationService } from "./social-notification.service";
import { ThumbnailService } from "./thumbnail.service";

/**
 * Friend Request Management System
 * Handles all friend request listeners with proper error handling and reconnection
 */
@Injectable()
export class FriendRequestService {
  private readonly logger = new Logger(FriendRequestService.name);
  private activeListeners = new Map<string, unknown>();
  private refreshIntervalRef: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly cookieManager: CookieManagerService,
    private readonly socialNotificationService: SocialNotificationService,
    private readonly concurrencyManager: ConcurrencyManagerService,
    private readonly thumbnailService: ThumbnailService,
    private readonly userService: UserService,
    private readonly retryService: RetryService,
    @Inject(forwardRef(() => TradeService))
    private readonly tradeService: TradeService,
    private readonly notificationService: NotificationService,
    @Inject(forwardRef(() => RobloxBlockQueueService))
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
  ) {}

  /**
   * Set up friend request listener for a specific owner
   * @param lobbyOwnerId Owner ID to set up listener for
   */
  async setupListener(lobbyOwnerId: string): Promise<void> {
    // If there's already an active listener, don't create another
    if (this.activeListeners.has(lobbyOwnerId)) return;

    const cookie = await this.cookieManager.getValidCookie(lobbyOwnerId);
    if (!cookie) {
      this.logger.error(`No valid cookies found for ${lobbyOwnerId}`);
      await this.socialNotificationService.sendErrorNotification(
        "Friend request setup",
        `No valid cookies found for bot ${lobbyOwnerId}`,
      );

      // Retry in a minute
      setTimeout(
        () => this.setupListener(lobbyOwnerId),
        SOCIALS_CONFIG.timeouts.friendRequestRetry,
      );
      return;
    }

    try {
      const friendRequestEvent = noblox.onFriendRequest({
        session: cookie.cookie,
      });
      this.activeListeners.set(lobbyOwnerId, friendRequestEvent);

      // Handle new friend requests
      friendRequestEvent.on("data", async (userId: number) => {
        await this.handleFriendRequest(lobbyOwnerId, userId);
      });

      // Handle errors with unified error handling
      friendRequestEvent.on("error", async (err: Error) => {
        await this.handleListenerError(lobbyOwnerId, "error", err.message);
      });

      // "closed" fires when the SignalR connection fully stops (after all reconnect attempts)
      friendRequestEvent.on("closed", async () => {
        await this.handleListenerError(
          lobbyOwnerId,
          "closed",
          "connection fully terminated",
        );
      });

      friendRequestEvent.on("connect", () => {
        this.logger.log(
          `Friend request listener for ${lobbyOwnerId} connected`,
        );
      });
    } catch (error) {
      this.logger.error(
        `Failed to set up friend request listener for ${lobbyOwnerId}:`,
        error,
      );
      await this.socialNotificationService.sendErrorNotification(
        "Friend request listener setup",
        error,
        {
          botId: lobbyOwnerId,
        },
      );

      // Retry in a minute
      setTimeout(
        () => this.setupListener(lobbyOwnerId),
        SOCIALS_CONFIG.timeouts.friendRequestRetry,
      );
    }
  }

  /**
   * Handle incoming friend requests
   * @param lobbyOwnerId Owner ID
   * @param userId User ID who sent the friend request
   */
  private async handleFriendRequest(
    lobbyOwnerId: string,
    userId: number,
  ): Promise<void> {
    if (!userId) {
      this.logger.error("Could not determine requester ID from data:", userId);
      return;
    }

    const userIdStr = userId.toString();

    const isRegistered = await this.userService.isUser(userIdStr);
    if (!isRegistered) {
      this.logger.log(
        `[FriendRequest] Ignoring friend request from non-user ${userId}`,
      );
      return;
    }

    if (await this.userService.isBanned(userIdStr)) {
      this.logger.log(
        `[FriendRequest] Ignoring friend request from banned user ${userId}`,
      );
      return;
    }

    const hasActiveSession =
      await this.tradeService.hasActiveTradeOrInventoryRequest(userIdStr);
    if (!hasActiveSession) {
      this.logger.log(
        `[FriendRequest] Ignoring friend request from ${userId} — no active trade or inventory request`,
      );
      return;
    }

    if (await this.handleImpersonator(lobbyOwnerId, userId)) return;

    try {
      const success = await this.cookieManager.executeWithCookieRetry(
        lobbyOwnerId,
        async (currentCookie) => {
          await this.retryService.withBackoff(
            async () => {
              await noblox.acceptFriendRequest(userId, undefined, {
                session: currentCookie.cookie,
              });
            },
            SOCIALS_CONFIG.retry.maxAttempts,
            SOCIALS_CONFIG.retry.initialDelay,
          );
          return true;
        },
      );

      if (!success) {
        this.logger.error(
          `Failed to accept friend request from ${userId} for ${lobbyOwnerId} after trying multiple cookies`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to accept friend request for ${lobbyOwnerId}:`,
        error,
      );
    }
  }

  /**
   * Fetches Roblox player info and runs impersonation checks against username
   * and displayName. Returns true if the caller should skip accepting.
   *
   * Severity gradient mirrors player-joined.handler.ts:
   *  - High confidence (close to bot name stem) → permanent block on all bots + DB ban.
   *  - Pattern-only (CORE + SWAP) → decline + Discord alert, no ban (false-positive risk on real users).
   *  - getPlayerInfo failure → fail closed: decline without banning so a flaky Roblox API doesn't bypass the gate.
   */
  private async handleImpersonator(
    lobbyOwnerId: string,
    userId: number,
  ): Promise<boolean> {
    let playerInfo: { username: string; displayName: string };
    try {
      playerInfo = await noblox.getPlayerInfo(userId);
    } catch (error) {
      this.logger.error(
        `[FriendRequest] Failed to fetch player info for ${userId} — declining friend request to fail closed:`,
        error,
      );
      return true;
    }

    const usernameCheck = checkImpersonation(playerInfo.username);
    const displayNameCheck = checkImpersonation(playerInfo.displayName);
    if (!usernameCheck.isImpersonator && !displayNameCheck.isImpersonator)
      return false;

    const match = usernameCheck.isImpersonator
      ? usernameCheck
      : displayNameCheck;
    const isHighConfidence = match.isCloseToBotName;
    const method = isHighConfidence
      ? match.hasCore && match.hasSwap
        ? "pattern+editdist"
        : "editdist"
      : "pattern";
    const action = isHighConfidence
      ? "Blocked on all bots + banned"
      : "Friend request declined (pattern-only, no ban)";

    this.logger.warn(
      `[FriendRequest] Impersonator detected (${method}) for ${playerInfo.username} (${userId}) — ${action}`,
    );

    void this.notificationService.sendDiscordNotification(
      `**Impersonator Detected (Friend Request)**\n` +
        `**Username:** ${playerInfo.username}\n` +
        `**Display Name:** ${playerInfo.displayName}\n` +
        `**Player ID:** ${userId}\n` +
        `**Lobby Owner:** ${lobbyOwnerId}\n` +
        `**Detection:** ${method}\n` +
        `**Action:** ${action}`,
      IMPERSONATION_ALERTS_WEBHOOK,
    );

    if (!isHighConfidence) return true;

    await Promise.all([
      this.robloxBlockQueueService
        .blockUserOnAllBots(userId, true)
        .catch((error) =>
          this.logger.error(
            `[FriendRequest] Failed to block impersonator ${userId} on all bots:`,
            error,
          ),
        ),
      this.userService
        .banByRobloxUserId(
          userId.toString(),
          `Impersonation detected via friend request (${method})`,
        )
        .catch((error) =>
          this.logger.error(
            `[FriendRequest] Failed to ban impersonator ${userId}:`,
            error,
          ),
        ),
    ]);

    return true;
  }

  /**
   * Handle listener errors with unified logic
   * @param lobbyOwnerId Owner ID
   * @param eventType Type of event that caused the error
   * @param details Error details
   */
  private async handleListenerError(
    lobbyOwnerId: string,
    eventType: string,
    details: string,
  ): Promise<void> {
    this.logger.error(
      `Friend request listener for ${lobbyOwnerId} ${eventType}: ${details}`,
    );
    await this.socialNotificationService.sendNotification(
      "friends down reconnecting",
    );

    // Remove from active listeners and retry
    if (this.activeListeners.has(lobbyOwnerId)) {
      this.activeListeners.delete(lobbyOwnerId);
      setTimeout(
        () => this.setupListener(lobbyOwnerId),
        SOCIALS_CONFIG.timeouts.friendRequestRetry,
      );
    }
  }

  /**
   * Clean up a specific listener
   * @param lobbyOwnerId Owner ID
   */
  private cleanupListener(lobbyOwnerId: string): void {
    const listener = this.activeListeners.get(lobbyOwnerId) as
      | { close: () => void }
      | undefined;
    if (listener) {
      try {
        listener.close();
      } catch (err) {
        this.logger.error(
          `Error closing friend request listener for ${lobbyOwnerId}:`,
          err,
        );
      }
      this.activeListeners.delete(lobbyOwnerId);
    }
  }

  /**
   * Update bot avatar image
   * @param ownerId Owner ID
   */
  private async updateBotImage(ownerId: string): Promise<void> {
    const result = await this.thumbnailService.updateBotAvatar(ownerId);
    if (!result.success) {
      this.logger.error(
        `Failed to update image for bot ${ownerId}:`,
        result.error,
      );
    }
  }

  /**
   * Set up listeners for all lobby owners
   * @param lobbyOwners Array of lobby owner IDs
   */
  async setupAllListeners(lobbyOwners: string[]): Promise<void> {
    try {
      await this.concurrencyManager.processBatch(
        lobbyOwners,
        async (ownerId) => {
          // Update bot image
          await this.updateBotImage(ownerId);

          // Set up friend request listener
          return await this.setupListener(ownerId);
        },
      );
    } catch (error) {
      this.logger.error("Error setting up friend request listeners:", error);
      await this.socialNotificationService.sendErrorNotification(
        "Friend request listeners setup",
        error,
      );
    }
  }

  /**
   * Start periodic refresh of all listeners
   * @param getLobbyOwners Function to get current lobby owners
   */
  startRefreshInterval(getLobbyOwners: () => Promise<string[]>): void {
    this.refreshIntervalRef = setInterval(async () => {
      try {
        const lobbyOwners = await getLobbyOwners();
        await this.setupAllListeners(lobbyOwners);
      } catch (error) {
        this.logger.error("Error in listener refresh interval:", error);
      }
    }, SOCIALS_CONFIG.intervals.listenerRefresh);
  }

  /**
   * Stop the refresh interval
   */
  stopRefreshInterval(): void {
    if (this.refreshIntervalRef) {
      clearInterval(this.refreshIntervalRef);
      this.refreshIntervalRef = null;
    }
  }

  /**
   * Get the number of active listeners
   * @returns Number of active listeners
   */
  getActiveListenerCount(): number {
    return this.activeListeners.size;
  }

  /**
   * Get all active listener IDs
   * @returns Array of owner IDs with active listeners
   */
  getActiveListenerIds(): string[] {
    return Array.from(this.activeListeners.keys());
  }

  /**
   * Clean up all listeners
   */
  cleanupAllListeners(): void {
    for (const [ownerId] of this.activeListeners) {
      this.cleanupListener(ownerId);
    }
    this.stopRefreshInterval();
  }
}
