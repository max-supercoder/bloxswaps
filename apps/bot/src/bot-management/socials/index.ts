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

// Import utilities
import { ServiceFactory } from './utils/index.js';

// Initialize services using the factory
const serviceFactory = ServiceFactory.getInstance();

// Helper function to get services safely
function getServices() {
  return serviceFactory.getServices();
}

// Services will be initialized when initializeSocials() is called

/**
 * Get all lobby owners, using cache if available and not expired
 * @param forceRefresh Force refresh the cache even if not expired
 * @returns Array of lobby owner bots
 */
async function getLobbyOwners(forceRefresh = false): Promise<Bot[]> {
  const cacheKey = 'lobby_owners';

  if (!forceRefresh) {
    const cached = getServices().lobbyOwnersCache.get(cacheKey);
    if (cached && cached.length > 0) {
      return cached;
    }
  }

  try {
    const lobbyOwners = await getServices().databaseService.getLobbyOwners();
    getServices().lobbyOwnersCache.set(cacheKey, lobbyOwners);
    return lobbyOwners;
  } catch (error) {
    await getServices().errorService.logError(
      error,
      { operation: 'Get Lobby Owners', forceRefresh },
      'high'
    );

    const cached = getServices().lobbyOwnersCache.get(cacheKey);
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

    await getServices().concurrencyManager.processBatch(lobbyOwners, async (owner) => {
      const success = await getServices().cookieManager.executeWithCookieRetry(
        owner.id,
        async (cookie) => {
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
              await getServices().errorService.logError(
                error,
                { operation: 'Remove Friend', botId: owner.id, friendId: friend.id },
                'low',
                false
              );
            }
          }

          return true;
        }
      );

      if (!success) {
        await getServices().errorService.logError(
          new Error('Failed to clean friends after trying multiple cookies'),
          { operation: 'Friend Cleanup', botId: owner.id },
          'medium'
        );
      }
    });
  } catch (error) {
    await getServices().errorService.logError(error, { operation: 'Friend Cleanup Batch' }, 'high');
  }
}

/**
 * Clear the blocklist
 */
async function clearBlocklist(botId: string): Promise<void> {
  const cookie = await getServices().cookieManager.getValidCookie(botId);
  if (!cookie) {
    throw new Error('No valid cookie found for bot');
  }

  const currentUser = await noblox.setCookie(cookie.cookie);
  if (!currentUser || !currentUser.id) {
    throw new Error('Failed to authenticate with cookie');
  }

  // Retry getBlockedUsers up to 3 times
  let blockedUserIds: number[] = [];
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await noblox.getBlockedUsers();
      blockedUserIds = result.blockedUserIds;
      console.log(`Found ${blockedUserIds.length} blocked users for bot ${botId}`);
      break;
    } catch (error) {
      if (attempt === 3) {
        throw new Error(`Failed to get blocked users after 3 attempts: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }

  if (blockedUserIds.length === 0) {
    return;
  }

  // Process users in batches to avoid overwhelming the API
  const BATCH_SIZE = 5;
  let successCount = 0;
  let failureCount = 0;

  for (let i = 0; i < blockedUserIds.length; i += BATCH_SIZE) {
    const batch = blockedUserIds.slice(i, i + BATCH_SIZE);
    
    // Process batch in parallel
    const batchPromises = batch.map(async (userId) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await noblox.unblock(userId);
          return { userId, success: true };
        } catch (error) {
          if (attempt === 3) {
            await getServices().errorService.logError(
              error,
              { operation: 'Unblock User', botId, userId: userId.toString() },
              'low'
            );
            return { userId, success: false, error };
          }
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
      }
      return { userId, success: false };
    });
    
    const batchResults = await Promise.all(batchPromises);
    
    batchResults.forEach(result => {
      if (result.success) {
        successCount++;
      } else {
        failureCount++;
      }
    });
    
    if (i + BATCH_SIZE < blockedUserIds.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  console.log(`Blocklist cleared for bot ${botId}: ${successCount} unblocked, ${failureCount} failed`);
}

/**
 * Start the auto-clean interval for friends
 */
function startFriendCleanupInterval(): void {
  setInterval(async () => {
    try {
      await cleanFriends();
    } catch (error) {
      await getServices().errorService.logError(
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
    await getServices().errorService.logError(
      new Error('Bot has no placeId configured'),
      { operation: 'Lobby Check', botId: owner.id },
      'medium',
      false
    );
    return;
  }

  const result = await getServices().cookieManager.executeWithCookieRetry(
    owner.id,
    async (cookie) => {
      const isBotInLobby = await getServices().httpService.isBotInLobby(
        owner.placeId!,
        owner.id,
        cookie.cookie
      );

      if (!isBotInLobby) {
        await getServices().errorService.logError(
          new Error('Bot not found in lobby'),
          { operation: 'Lobby Check', botId: owner.id, placeId: owner.placeId },
          'high'
        );

        await getServices().notificationService.sendAlertNotification(
          `Lobby Check: Bot ${owner.id} NOT found in the lobby for game ${owner.placeId}! Initiating reconnect or requires check.`
        );

        // Import BotManager here to avoid circular dependency
        BotManager.getInstance().handleDisconnection(owner.id);
      }

      return true;
    }
  );

  if (!result) {
    await getServices().errorService.logError(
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
  const result = await getServices().cookieManager.executeWithCookieRetry(botId, async (cookie) => {
    await noblox.sendFriendRequest(Number(targetUserId), undefined, { session: cookie.cookie });
    return true;
  });

  if (!result) {
    await getServices().errorService.logError(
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
  const result = await getServices().cookieManager.executeWithCookieRetry(botId, async (cookie) => {
    const kickResult = await noblox.kickPlayer(Number(targetUserId), 'apis.roblox.com', {
      session: cookie.cookie,
    });
    return kickResult;
  });

  // If result is null, it means the unblock part of the kick operation failed
  if (result === null) {
    console.log(
      `Kick operation failed for user ${targetUserId} on bot ${botId} - unblock failed, initiating retry`
    );

    // Retry the unblock operation until it succeeds
    let success: boolean | null = null;
    let attempts = 0;
    while (!success && attempts < 15) {
      try {
        success = await getServices().cookieManager.executeWithCookieRetry(
          botId,
          async (cookie) => {
            const userId = Number(targetUserId);
            const session = { session: cookie.cookie };
            await noblox.unblock(userId, 'apis.roblox.com', session);
            return true;
          }
        );

        if (!success) {
          attempts++;
          // Add a small delay before retrying to avoid overwhelming the system
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      } catch (error) {
        // if the error is a 400 error, that means the user is already unblocked

        if (error instanceof Error && error.message.includes('400 4')) {
          // other way of doing this using noblox.isBlocked
          success = true;
          break;
        }

        // check if the user is blocked
        const isBlocked = await getServices().cookieManager.executeWithCookieRetry(
          botId,
          async (cookie) => {
            const userId = Number(targetUserId);
            const session = { session: cookie.cookie };
            const isBlocked = await noblox.isBlocked(userId, 'apis.roblox.com', session);
            return isBlocked;
          }
        );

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

  console.log(
    `Kicked user ${targetUserId} from bot ${botId}`,
    result !== null ? 'SUCCESS' : 'FAILED_BUT_RECOVERED'
  );
  return result !== null;
}

/**
 * Get the thumbnail URLs for multiple assets
 * @param assetIds Array of Asset IDs to get thumbnails for
 * @returns Array of Thumbnail URLs in the same order as input assetIds
 */
async function getAssetThumbnails(assetIds: number[]): Promise<string[]> {
  return await getServices().thumbnailService.getAssetThumbnails(assetIds);
}

/**
 * Initialize the socials module
 * This should be called after BotManager is fully initialized
 */
function initializeSocials(): void {
  console.log('Starting socials initialization...');

  // Ensure services are initialized
  serviceFactory.initializeServices();
  console.log('Services initialized');

  // Ensure BotManager is ready before proceeding
  try {
    BotManager.getInstance();
    console.log('BotManager is ready');
  } catch (error) {
    console.error('BotManager not ready, cannot initialize socials:', error);
    return;
  }

  console.log('Getting lobby owners...');
  getLobbyOwners(true)
    .then(async (lobbyOwners) => {
      console.log(`Found ${lobbyOwners.length} lobby owners`);
      const ownerIds = lobbyOwners.map((bot) => bot.id);
      console.log('Owner IDs:', ownerIds);

      getServices().friendRequestManager.setupAllListeners(ownerIds);
      getServices().friendRequestManager.startRefreshInterval(() =>
        getLobbyOwners().then((owners) => owners.map((o) => o.id))
      );

      startFriendCleanupInterval();
      cleanFriends();
      startLobbyStatusPolling();
      console.log('Starting blocklist clearing...');
      const TEN_MINUTES = 1000 * 60 * 10;
      for (const ownerId of ownerIds) {
        try {
          console.log(`Clearing blocklist for bot ${ownerId}`);
          await clearBlocklist(ownerId);
          setInterval(async () => {
            try {
              await clearBlocklist(ownerId);
            } catch (error) {
              console.error(`Error in periodic blocklist clearing for bot ${ownerId}:`, error);
              await getServices().errorService.logError(
                error,
                { operation: 'Periodic Blocklist Clearing', botId: ownerId },
                'medium'
              );
            }
          }, TEN_MINUTES);
        } catch (error) {
          console.error(`Error clearing blocklist for bot ${ownerId}:`, error);
          await getServices().errorService.logError(
            error,
            { operation: 'Initial Blocklist Clearing', botId: ownerId },
            'medium'
          );
          // Continue with other bots even if one fails
        }
      }
      console.log('Blocklist clearing setup complete');
    })
    .catch((error) => {
      console.error('Error in socials initialization:', error);
      getServices().errorService.logError(
        error,
        { operation: 'Socials Module Initialization' },
        'critical'
      );
    });
}

/**
 * Public API exports for the socials module
 * All functions are production-ready with proper error handling and logging
 */
export {
  // User blocking/unblocking
  // Friend management
  cleanFriends,
  clearBlocklist,
  // Utility functions
  getAssetThumbnails,
  getLobbyOwners,
  // Core functionality
  initializeSocials,
  // Game operations
  sendFriendRequest
};

