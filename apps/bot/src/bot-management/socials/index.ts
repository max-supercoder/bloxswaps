/**
 * Socials Module - Main Entry Point
 * Production-grade social features for bot management including friend requests,
 * user blocking/unblocking, and recovery services
 */

import type { Bot } from "@bloxswaps/database";
import noblox from "noblox.js";
import { botManager } from "../core/bot.manager.js";
import { userService } from "../../communication/services/user.js";

// Import types and constants
import { SOCIALS_CONFIG } from "./constants/index.js";

// Import utilities
import { ServiceFactory } from "./utils/index.js";

// Initialize services using the factory
const serviceFactory = ServiceFactory.getInstance();

// Helper function to get services safely
function getServices() {
  return serviceFactory.getServices();
}

// Track active blocklist clearing intervals per bot to prevent duplicates
const activeBlocklistIntervals = new Set<string>();

// Services will be initialized when initializeSocials() is called

/**
 * Get all lobby owners, using cache if available and not expired
 * @param forceRefresh Force refresh the cache even if not expired
 * @returns Array of lobby owner bots
 */
async function getLobbyOwners(forceRefresh = false): Promise<Bot[]> {
  const cacheKey = "lobby_owners";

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
      { operation: "Get Lobby Owners", forceRefresh },
      "high",
    );

    const cached = getServices().lobbyOwnersCache.get(cacheKey);
    if (cached && cached.length > 0) {
      return cached;
    }

    throw error;
  }
}

/**
 * Clean friends for a single bot
 */
async function cleanFriendsForBot(botId: string): Promise<void> {
  const success = await getServices().cookieManager.executeWithCookieRetry(
    botId,
    async (cookie) => {
      const friends = await noblox.getFriends(Number(botId), "friends.roblox.com", {
        session: cookie.cookie,
      });

      if (!friends.data || friends.data.length === 0) {
        return true;
      }

      for (const friend of friends.data) {
        try {
          await noblox.removeFriend(friend.id, "friends.roblox.com", {
            session: cookie.cookie,
          });
        } catch (error) {
          await getServices().errorService.logError(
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
    await getServices().errorService.logError(
      new Error("Failed to clean friends after trying multiple cookies"),
      { operation: "Friend Cleanup", botId },
      "medium",
    );
  }
}

/**
 * Clean all friends for all owners
 */
async function cleanFriends(): Promise<void> {
  try {
    const lobbyOwners = await getLobbyOwners();

    await getServices().concurrencyManager.processBatch(lobbyOwners, async (owner) => {
      await cleanFriendsForBot(owner.id);
    });
  } catch (error) {
    await getServices().errorService.logError(error, { operation: "Friend Cleanup Batch" }, "high");
  }
}

/**
 * Clear the blocklist
 */
async function clearBlocklist(botId: string): Promise<void> {
  const cookie = await getServices().cookieManager.getValidCookie(botId);
  if (!cookie) {
    throw new Error("No valid cookie found for bot");
  }

  // Retry getBlockedUsers up to 3 times
  let blockedUserIds: number[] = [];
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const result = await noblox.getBlockedUsers(undefined, "apis.roblox.com", {
        session: cookie.cookie,
      });
      blockedUserIds = result.blockedUserIds;
      console.log(`Found ${blockedUserIds.length} blocked users for bot ${botId}`);
      break;
    } catch (error) {
      if (attempt === 3) {
        throw new Error(
          `Failed to get blocked users after 3 attempts: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }

  if (blockedUserIds.length === 0) {
    return;
  }

  // Fetch all banned IDs in one query so we don't hit the DB once per user
  const bannedIds = await userService.getBannedUserIds(blockedUserIds.map(String));

  // Process users in batches to avoid overwhelming the API
  const BATCH_SIZE = 5;
  let successCount = 0;
  let failureCount = 0;

  for (let i = 0; i < blockedUserIds.length; i += BATCH_SIZE) {
    const batch = blockedUserIds.slice(i, i + BATCH_SIZE);

    // Process batch in parallel
    const batchPromises = batch.map(async (userId) => {
      // Never unblock banned users — their block must persist
      if (bannedIds.has(String(userId))) return { userId, success: true };

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await noblox.unblock(userId, "apis.roblox.com", { session: cookie.cookie });
          return { userId, success: true };
        } catch (error) {
          if (attempt === 3) {
            await getServices().errorService.logError(
              error,
              { operation: "Unblock User", botId, userId: userId.toString() },
              "low",
            );
            return { userId, success: false, error };
          }
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
        }
      }
      return { userId, success: false };
    });

    const batchResults = await Promise.all(batchPromises);

    for (const result of batchResults) {
      if (result.success) {
        successCount++;
      } else {
        failureCount++;
      }
    }

    if (i + BATCH_SIZE < blockedUserIds.length) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  console.log(
    `Blocklist cleared for bot ${botId}: ${successCount} unblocked, ${failureCount} failed`,
  );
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
async function checkBotInLobby(owner: Bot): Promise<void> {
  if (!owner.placeId) {
    await getServices().errorService.logError(
      new Error("Bot has no placeId configured"),
      { operation: "Lobby Check", botId: owner.id },
      "medium",
      false,
    );
    return;
  }

  const result = await getServices().cookieManager.executeWithCookieRetry(
    owner.id,
    async (cookie) => {
      const isBotInLobby = await getServices().httpService.isBotInLobby(
        owner.placeId!,
        owner.id,
        cookie.cookie,
      );

      if (!isBotInLobby) {
        await getServices().errorService.logError(
          new Error("Bot not found in lobby"),
          { operation: "Lobby Check", botId: owner.id, placeId: owner.placeId },
          "high",
        );

        await getServices().notificationService.sendAlertNotification(
          `Lobby Check: Bot ${owner.id} NOT found in the lobby for game ${owner.placeId}! Initiating reconnect or requires check.`,
        );

        // Import BotManager here to avoid circular dependency
        botManager.handleDisconnection(owner.id);
      }

      return true;
    },
  );

  if (!result) {
    await getServices().errorService.logError(
      new Error("Error fetching lobby status after trying multiple cookies"),
      { operation: "Lobby Check", botId: owner.id },
      "high",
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
      console.error("Error in lobby status polling:", error);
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
    await noblox.sendFriendRequest(Number(targetUserId), "friends.roblox.com", {
      session: cookie.cookie,
    });
    return true;
  });

  if (!result) {
    await getServices().errorService.logError(
      new Error("Failed to send friend request after trying multiple cookies"),
      { operation: "Send Friend Request", botId, targetUserId },
      "medium",
    );
  }

  return result === true;
}

/**
 * Get the thumbnail URLs for multiple assets
 * @param assetIds Array of Asset IDs to get thumbnails for
 * @returns Array of Thumbnail URLs in the same order as input assetIds
 */
async function getAssetThumbnails(assetIds: number[]) {
  return await getServices().thumbnailService.getAssetThumbnails(assetIds);
}

async function initializeBotSocials(botId: string): Promise<void> {
  try {
    const lobbyOwners = await getLobbyOwners(true);
    const isLobbyOwner = lobbyOwners.some((owner) => owner.id === botId);
    if (!isLobbyOwner) return;

    await getServices().friendRequestManager.setupAllListeners([botId]);
    await cleanFriendsForBot(botId);

    if (!activeBlocklistIntervals.has(botId)) {
      const CLEAR_BLOCKLIST_INTERVAL = 1000 * 60 * 2;
      activeBlocklistIntervals.add(botId);

      try {
        await clearBlocklist(botId);
      } catch (error) {
        console.error(`Error clearing blocklist for bot ${botId}:`, error);
      }

      setInterval(async () => {
        try {
          await clearBlocklist(botId);
        } catch (error) {
          console.error(`Error in periodic blocklist clearing for bot ${botId}:`, error);
        }
      }, CLEAR_BLOCKLIST_INTERVAL);
    }

    console.log(`Socials initialized for bot ${botId}`);
  } catch (error) {
    console.error(`Error initializing socials for bot ${botId}:`, error);
  }
}

/**
 * Initialize the socials module
 * This should be called after BotManager is fully initialized
 */
function initializeSocials(): void {
  console.log("Starting socials initialization...");

  // Ensure services are initialized
  serviceFactory.initializeServices();
  console.log("Services initialized");

  console.log("Getting lobby owners...");
  getLobbyOwners(true)
    .then(async (lobbyOwners) => {
      console.log(`Found ${lobbyOwners.length} lobby owners`);
      const ownerIds = lobbyOwners.map((bot) => bot.id);
      console.log("Owner IDs:", ownerIds);

      getServices().friendRequestManager.setupAllListeners(ownerIds);
      getServices().friendRequestManager.startRefreshInterval(() =>
        getLobbyOwners().then((owners) => owners.map((o) => o.id)),
      );

      startFriendCleanupInterval();
      cleanFriends();
      startLobbyStatusPolling();
      console.log("Starting blocklist clearing...");
      const CLEAR_BLOCKLIST_INTERVAL = 1000 * 60 * 2;
      for (const ownerId of ownerIds) {
        activeBlocklistIntervals.add(ownerId);

        try {
          console.log(`Clearing blocklist for bot ${ownerId}`);
          await clearBlocklist(ownerId);
        } catch (error) {
          console.error(`Error clearing blocklist for bot ${ownerId}:`, error);
          await getServices().errorService.logError(
            error,
            { operation: "Initial Blocklist Clearing", botId: ownerId },
            "medium",
          );
        }

        setInterval(async () => {
          try {
            await clearBlocklist(ownerId);
          } catch (error) {
            console.error(`Error in periodic blocklist clearing for bot ${ownerId}:`, error);
            await getServices().errorService.logError(
              error,
              { operation: "Periodic Blocklist Clearing", botId: ownerId },
              "medium",
            );
          }
        }, CLEAR_BLOCKLIST_INTERVAL);
      }
      console.log("Blocklist clearing setup complete");
    })
    .catch((error) => {
      console.error("Error in socials initialization:", error);
      getServices().errorService.logError(
        error,
        { operation: "Socials Module Initialization" },
        "critical",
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
  initializeBotSocials,
  initializeSocials,
  // Game operations
  sendFriendRequest
};

