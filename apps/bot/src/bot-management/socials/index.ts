/**
 * Socials Module - Main Entry Point
 * Production-grade social features for bot management including friend requests,
 * user blocking/unblocking, and recovery services
 */

import { Bot } from '@bloxswaps/database';
import noblox from 'noblox.js';
import { BotManager } from '../core/bot.manager.js';

// Import types and constants
import { SOCIALS_CONFIG } from './constants/index.js';
import type { BlockedUserInfo, RecoveryServiceStatus } from './types/index.js';

// Import utilities
import { ServiceFactory } from './utils/index.js';

// Initialize services using the factory
const serviceFactory = ServiceFactory.getInstance();
const services = serviceFactory.initializeServices();

/**
 * Get all lobby owners, using cache if available and not expired
 * @param forceRefresh Force refresh the cache even if not expired
 * @returns Array of lobby owner bots
 */
async function getLobbyOwners(forceRefresh = false): Promise<Bot[]> {
  const cacheKey = 'lobby_owners';

  if (!forceRefresh) {
    const cached = services.lobbyOwnersCache.get(cacheKey);
    if (cached && cached.length > 0) {
      return cached;
    }
  }

  try {
    const lobbyOwners = await services.databaseService.getLobbyOwners();
    services.lobbyOwnersCache.set(cacheKey, lobbyOwners);
    return lobbyOwners;
  } catch (error) {
    await services.errorService.logError(
      error,
      { operation: 'Get Lobby Owners', forceRefresh },
      'high'
    );

    const cached = services.lobbyOwnersCache.get(cacheKey);
    if (cached && cached.length > 0) {
      return cached;
    }

    throw error;
  }
}

/**
 * Clean all friends for all owners
 */
async function cleanFriends(): Promise<void> {
  try {
    const lobbyOwners = await getLobbyOwners();

    await services.concurrencyManager.processBatch(lobbyOwners, async (owner) => {
      const success = await services.cookieManager.executeWithCookieRetry(owner.id, async (cookie) => {
        const friends = await noblox.getFriends(Number(owner.id), undefined, {
          session: cookie.cookie,
        });

        if (!friends.data || friends.data.length === 0) {
          return true;
        }

        for (const friend of friends.data) {
          try {
            await noblox.removeFriend(friend.id, undefined, { session: cookie.cookie });
          } catch (error) {
            await services.errorService.logError(
              error,
              { operation: 'Remove Friend', botId: owner.id, friendId: friend.id },
              'low',
              false
            );
          }
        }

        return true;
      });

      if (!success) {
        await services.errorService.logError(
          new Error('Failed to clean friends after trying multiple cookies'),
          { operation: 'Friend Cleanup', botId: owner.id },
          'medium'
        );
      }
    });
  } catch (error) {
    await services.errorService.logError(
      error,
      { operation: 'Friend Cleanup Batch' },
      'high'
    );
  }
}

/**
 * Start the auto-clean interval for friends
 */
function startFriendCleanupInterval(): void {
  setInterval(async () => {
    try {
      await cleanFriends();
    } catch (error) {
      await services.errorService.logError(
        error,
        { operation: 'Friend Cleanup Interval' },
        'critical'
      );
    }
  }, SOCIALS_CONFIG.intervals.friendCleanup);
}

/**
 * Check if a bot is in the lobby
 * @param owner Bot owner information
 */
async function checkBotInLobby(owner: Bot): Promise<void> {
  if (!owner.placeId) {
    await services.errorService.logError(
      new Error('Bot has no placeId configured'),
      { operation: 'Lobby Check', botId: owner.id },
      'medium',
      false
    );
    return;
  }

  const result = await services.cookieManager.executeWithCookieRetry(owner.id, async (cookie) => {
    const isBotInLobby = await services.httpService.isBotInLobby(
      owner.placeId!,
      owner.id,
      cookie.cookie
    );

    if (!isBotInLobby) {
      await services.errorService.logError(
        new Error('Bot not found in lobby'),
        { operation: 'Lobby Check', botId: owner.id, placeId: owner.placeId },
        'high'
      );

      await services.notificationService.sendAlertNotification(
        `Lobby Check: Bot ${owner.id} NOT found in the lobby for game ${owner.placeId}! Initiating reconnect or requires check.`
      );

      // Import BotManager here to avoid circular dependency
      BotManager.getInstance().handleDisconnection(owner.id);
    }

    return true;
  });

  if (!result) {
    await services.errorService.logError(
      new Error('Error fetching lobby status after trying multiple cookies'),
      { operation: 'Lobby Check', botId: owner.id },
      'high'
    );
  }
}

/**
 * Start lobby status polling
 */
function startLobbyStatusPolling(): void {
  setInterval(async () => {
    try {
      const lobbyOwners = await getLobbyOwners();
      for (const owner of lobbyOwners) {
        await checkBotInLobby(owner);
      }
    } catch (error) {
      console.error('Error in lobby status polling:', error);
    }
  }, SOCIALS_CONFIG.intervals.lobbyStatusPoll);
}

/**
 * Send a friend request to a specific bot
 * @param botId Bot ID to send friend request to
 * @param targetUserId User ID to send friend request to
 * @returns Boolean indicating if friend request was sent
 */
async function sendFriendRequest(botId: string, targetUserId: string): Promise<boolean> {
  const result = await services.cookieManager.executeWithCookieRetry(botId, async (cookie) => {
    await noblox.sendFriendRequest(Number(targetUserId), undefined, { session: cookie.cookie });
    return true;
  });

  if (!result) {
    await services.errorService.logError(
      new Error('Failed to send friend request after trying multiple cookies'),
      { operation: 'Send Friend Request', botId, targetUserId },
      'medium'
    );
  }

  return result === true;
}

/**
 * Kick a player from the game
 * @param botId Bot ID to perform the kick operation
 * @param targetUserId User ID to kick from the game
 * @returns Boolean indicating if kick operation was successful
 */
async function kickPlayer(botId: string, targetUserId: string): Promise<boolean> {
  const result = await services.cookieManager.executeWithCookieRetry(botId, async (cookie) => {
    const kickResult = await noblox.kickPlayer(Number(targetUserId), 'apis.roblox.com', { session: cookie.cookie });
    return kickResult;
  });

  // If result is null, it means the unblock part of the kick operation failed
  if (result === null) {
    console.log(`Kick operation failed for user ${targetUserId} on bot ${botId} - unblock failed, initiating retry`);

    // Retry the unblock operation until it succeeds
    let success: boolean | null = null;
    let attempts = 0;
    while (!success && attempts < 15) {

      try {
        success = await services.cookieManager.executeWithCookieRetry(botId, async (cookie) => {
          const userId = Number(targetUserId);
          const session = { session: cookie.cookie };
          await noblox.unblock(userId, 'apis.roblox.com', session);
          return true;
        });

        if (!success) {
          attempts++;
          // Add a small delay before retrying to avoid overwhelming the system
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        // if the error is a 400 error, that means the user is already unblocked
        
        if (error instanceof Error && error.message.includes('400 4')) {
          // other way of doing this using noblox.isBlocked 
          success = true;
          break;
        }

        // check if the user is blocked
        const isBlocked = await services.cookieManager.executeWithCookieRetry(botId, async (cookie) => {
          const userId = Number(targetUserId);
          const session = { session: cookie.cookie };
          const isBlocked = await noblox.isBlocked(userId, 'apis.roblox.com', session);
          return isBlocked;
        });

        // if the user is not blocked, that means the unblock operation has failed
        if (!isBlocked) {
          success = true;
          break;
        }


        console.error(`Failed to unblock user ${targetUserId} on bot ${botId}:`, error);
      }
    }
    console.log(`Successfully unblocked user ${targetUserId} on bot ${botId} after retry`);
  }

  console.log(`Kicked user ${targetUserId} from bot ${botId}`, result !== null ? 'SUCCESS' : 'FAILED_BUT_RECOVERED');
  return result !== null;
}

/**
 * Get the thumbnail URLs for multiple assets
 * @param assetIds Array of Asset IDs to get thumbnails for
 * @returns Array of Thumbnail URLs in the same order as input assetIds
 */
async function getAssetThumbnails(assetIds: number[]): Promise<string[]> {
  return await services.thumbnailService.getAssetThumbnails(assetIds);
}

/**
 * Initialize the socials module
 * This should be called after BotManager is fully initialized
 */
function initializeSocials(): void {
  getLobbyOwners(true)
    .then(async (lobbyOwners) => {
      const ownerIds = lobbyOwners.map((bot) => bot.id);

      await services.friendRequestManager.setupAllListeners(ownerIds);
      services.friendRequestManager.startRefreshInterval(() =>
        getLobbyOwners().then(owners => owners.map(o => o.id))
      );

      startFriendCleanupInterval();
      cleanFriends();
      startLobbyStatusPolling();
      services.userBlockingService.startRecoveryService();
    })
    .catch((error) => {
      services.errorService.logError(
        error,
        { operation: 'Socials Module Initialization' },
        'critical'
      );
    });
}

// Wrapper functions for UserBlockingService
const addPermanentlyBlockedUser = (robloxUserId: string, robloxUsername?: string): void =>
  services.userBlockingService.addPermanentlyBlockedUser(robloxUserId, robloxUsername);

const removePermanentlyBlockedUser = (robloxUserId: string): void =>
  services.userBlockingService.removePermanentlyBlockedUser(robloxUserId);

const isPermanentlyBlocked = (robloxUserId: string): boolean =>
  services.userBlockingService.isPermanentlyBlocked(robloxUserId);

const getPendingUnblocks = (): BlockedUserInfo[] =>
  services.userBlockingService.getPendingUnblocks();

const getPermanentlyBlockedUsers = (): string[] =>
  services.userBlockingService.getPermanentlyBlockedUsers();

const manualRetryUnblock = (robloxUserId: string, botId: string): Promise<boolean> =>
  services.userBlockingService.manualRetryUnblock(robloxUserId, botId);

const forceUnblockUser = (robloxUserId: string, botId?: string): void =>
  services.userBlockingService.forceUnblockUser(robloxUserId, botId);

const startRecoveryService = (): void =>
  services.userBlockingService.startRecoveryService();

const stopRecoveryService = (): void =>
  services.userBlockingService.stopRecoveryService();

const getRecoveryServiceStatus = (): RecoveryServiceStatus =>
  services.userBlockingService.getRecoveryServiceStatus();

/**
 * Public API exports for the socials module
 * All functions are production-ready with proper error handling and logging
 */
export {

    // User blocking/unblocking
    addPermanentlyBlockedUser,
    // Friend management
    cleanFriends, forceUnblockUser,
    // Utility functions
    getAssetThumbnails,
    getLobbyOwners,
    // Recovery and monitoring
    getPendingUnblocks,
    getPermanentlyBlockedUsers,
    getRecoveryServiceStatus,
    // Core functionality
    initializeSocials, isPermanentlyBlocked,
    // Game operations
    kickPlayer, manualRetryUnblock, removePermanentlyBlockedUser, sendFriendRequest, startRecoveryService,
    stopRecoveryService,
    // Types (for external use)
    type BlockedUserInfo,
    type RecoveryServiceStatus
};

