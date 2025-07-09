import { Bot, prisma } from '@bloxswaps/database';
import axios from 'axios';
import noblox from 'noblox.js';
import { BotManager } from './bot.manager.js';
import { sendDiscordNotification } from './utils/notify.js';

// Cache for valid cookies to avoid unnecessary DB queries
const validCookieCache = new Map<string, { id: string; cookie: string }>();

// Map to keep track of active friend request listeners
const activeFriendRequestListeners = new Map<string, any>();

// Cache for lobby owners to avoid repetitive DB queries
let lobbyOwnersCache: Bot[] = [];
let lastLobbyOwnersFetch = 0;
const LOBBY_OWNERS_CACHE_TTL = 10 * 60 * 1000; // 10 minutes TTL

// Get database service lazily to avoid circular dependency
function getDb() {
  return BotManager.getInstance().db;
}

/**
 * Get all lobby owners, using cache if available and not expired
 * @param forceRefresh Force refresh the cache even if not expired
 * @returns Array of lobby owner IDs
 */
async function getLobbyOwners(forceRefresh = false): Promise<Bot[]> {
  const now = Date.now();

  // Return cached value if it's still valid and not forcing refresh
  if (
    !forceRefresh &&
    lobbyOwnersCache.length > 0 &&
    now - lastLobbyOwnersFetch < LOBBY_OWNERS_CACHE_TTL
  ) {
    return lobbyOwnersCache;
  }

  // Fetch fresh data from DB
  try {
    const lobbyOwners = await getDb().getLobbyOwner();
    lobbyOwnersCache = lobbyOwners;
    lastLobbyOwnersFetch = now;
    return lobbyOwners;
  } catch (error) {
    console.error('Failed to fetch lobby owners:', error);
    // If we have cached data, return it even if expired
    if (lobbyOwnersCache.length > 0) {
      return lobbyOwnersCache;
    }
    // Otherwise, throw the error
    throw error;
  }
}

/**
 * Cookie Rotation Strategy implementation
 * Manages cookies and ensures they are rotated in a round-robin fashion
 */
class CookieRotator {
  // Map of owner to their cookies
  private ownerCookies: Map<string, { id: string; cookie: string }[]> = new Map();
  // Current index for each owner
  private currentIndexes: Map<string, number> = new Map();

  /**
   * Add or update cookies for an owner
   */
  addCookies(owner: string, cookies: { id: string; cookie: string }[]): void {
    // Don't reset current index if we're just updating cookies
    if (!this.ownerCookies.has(owner)) {
      this.currentIndexes.set(owner, 0);
    }

    this.ownerCookies.set(owner, cookies);
  }
  /**
   * Remove a failed cookie from rotation
   * @returns true if the cookie was found and removed
   */
  removeCookie(owner: string, cookieId: string): boolean {
    const cookies = this.ownerCookies.get(owner);
    if (!cookies) return false;

    const initialLength = cookies.length;
    const filteredCookies = cookies.filter((cookie) => cookie.id !== cookieId);

    if (filteredCookies.length < initialLength) {
      // Cookie was found and removed
      this.ownerCookies.set(owner, filteredCookies);

      // Reset index if needed
      const currentIndex = this.currentIndexes.get(owner) || 0;
      if (currentIndex >= filteredCookies.length) {
        this.currentIndexes.set(owner, 0);
      }

      return true;
    }

    return false;
  }
}

/**
 * Concurrency Manager for parallel processing
 * Controls how many operations can run in parallel
 */
class ConcurrencyManager {
  /**
   * Create a new concurrency manager
   * @param maxConcurrent Maximum number of concurrent operations
   */
  constructor(private maxConcurrent: number = 3) {}

  /**
   * Process an array of items with controlled concurrency
   * @param items Array of items to process
   * @param processFn Function to process each item
   * @returns Array of results
   */
  async processBatch<T, R>(items: T[], processFn: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = [];

    // Process in batches of maxConcurrent size
    for (let i = 0; i < items.length; i += this.maxConcurrent) {
      const batch = items.slice(i, i + this.maxConcurrent);

      // Process current batch in parallel
      const batchResults = await Promise.all(
        batch.map(async (item) => {
          try {
            return await processFn(item);
          } catch (error) {
            console.error(`Error processing item:`, error);
            throw error;
          }
        })
      );

      results.push(...batchResults);
    }

    return results;
  }
}

// Initialize our utility classes
const cookieRotator = new CookieRotator();
const concurrencyManager = new ConcurrencyManager(3); // Process 3 owners at a time
// Kick operation concurrency management
const activeKicks = new Map<string, Promise<boolean>>(); // Track active kicks by botId-userId
const botQueues = new Map<
  string,
  Array<{ userId: string; resolve: (result: boolean) => void; reject: (error: any) => void }>
>(); // Queue per bot
const botProcessing = new Set<string>(); // Track which bots are currently processing

// Enhanced blocked users tracking (in-memory)
interface BlockedUserInfo {
  robloxUserId: string;
  robloxUsername?: string;
  botId: string;
  blockedAt: Date;
  reason: 'KICK_OPERATION' | 'PERMANENT_BLOCK';
  unblockAttempts: number;
  lastUnblockAttempt?: Date;
  shouldRemainBlocked: boolean; // true for bot impersonators, false for kick operations
}

// In-memory tracking of blocked users that need recovery
const pendingUnblocks = new Map<string, BlockedUserInfo>(); // key: `${botId}-${userId}`
const permanentlyBlockedUsers = new Set<string>(); // Users who should remain blocked (bot impersonators)
const unblockRetryQueue = new Map<string, NodeJS.Timeout>(); // Retry timers for failed unblocks

// Recovery service configuration
const RECOVERY_SERVICE_INTERVAL = 5 * 60 * 1000; // 5 minutes
let recoveryServiceTimer: NodeJS.Timeout | null = null;

/**
 * Schedule a retry for a failed unblock operation
 * @param userKey The unique key for the user-bot combination
 * @param userInfo Information about the blocked user
 */
function scheduleUnblockRetry(userKey: string, userInfo: BlockedUserInfo): void {
  // Clear any existing retry timer
  clearUnblockRetry(userKey);

  // Calculate exponential backoff delay (1min, 2min, 4min, 8min, 16min max)
  const baseDelay = 60000; // 1 minute
  const maxDelay = 16 * 60000; // 16 minutes
  const delay = Math.min(baseDelay * Math.pow(2, userInfo.unblockAttempts), maxDelay);

  const timer = setTimeout(async () => {
    await retryUnblockOperation(userKey, userInfo);
  }, delay);

  unblockRetryQueue.set(userKey, timer);
}

/**
 * Clear a scheduled unblock retry
 * @param userKey The unique key for the user-bot combination
 */
function clearUnblockRetry(userKey: string): void {
  const timer = unblockRetryQueue.get(userKey);
  if (timer) {
    clearTimeout(timer);
    unblockRetryQueue.delete(userKey);
  }
}

/**
 * Retry an unblock operation for a user who got stuck in blocked state
 * @param userKey The unique key for the user-bot combination
 * @param userInfo Information about the blocked user
 */
async function retryUnblockOperation(userKey: string, userInfo: BlockedUserInfo): Promise<void> {
  const maxRetries = 5;

  // Check if user should remain blocked (bot impersonator)
  if (userInfo.shouldRemainBlocked || permanentlyBlockedUsers.has(userInfo.robloxUserId)) {
    pendingUnblocks.delete(userKey);
    return;
  }

  // Check if we've exceeded max retries
  if (userInfo.unblockAttempts >= maxRetries) {
    console.error(
      `Max unblock retries exceeded for user ${userInfo.robloxUserId} on bot ${userInfo.botId}`
    );

    // Send notification about stuck user
    try {
      await sendDiscordNotification(
        `🚨 STUCK BLOCKED USER: User ${userInfo.robloxUserId} remains blocked on bot ${userInfo.botId} after ${maxRetries} retry attempts. Manual intervention required.`
      );
    } catch (error) {
      console.error('Failed to send Discord notification for stuck user:', error);
    }

    pendingUnblocks.delete(userKey);
    return;
  }

  // Attempt to unblock the user
  try {
    const success = await executeWithCookieRetry(userInfo.botId, async (cookie) => {
      const userId = Number(userInfo.robloxUserId);
      const session = { session: cookie.cookie };

      // Try to unblock the user
      await noblox.unblock(userId, 'apis.roblox.com', session);
      return true;
    });

    if (success) {
      // Success - remove from pending
      pendingUnblocks.delete(userKey);
      console.log(
        `Successfully unblocked stuck user ${userInfo.robloxUserId} on bot ${userInfo.botId} after ${userInfo.unblockAttempts + 1} attempts`
      );
    } else {
      throw new Error('Unblock operation failed');
    }
  } catch (error) {
    // Update retry count and schedule next attempt
    userInfo.unblockAttempts++;
    userInfo.lastUnblockAttempt = new Date();

    console.warn(
      `Unblock retry ${userInfo.unblockAttempts}/${maxRetries} failed for user ${userInfo.robloxUserId} on bot ${userInfo.botId}:`,
      error
    );

    // Schedule next retry
    scheduleUnblockRetry(userKey, userInfo);
  }
}

/**
 * Process the next kick operation in the bot's queue
 */
async function processNextKickInQueue(botId: string): Promise<void> {
  const queue = botQueues.get(botId);
  if (!queue || queue.length === 0) {
    botProcessing.delete(botId);
    return;
  }

  const { userId, resolve, reject } = queue.shift()!;

  try {
    const result = await executeKickOperation(botId, userId);
    resolve(result);
  } catch (error) {
    reject(error);
  }

  // Process next in queue
  setImmediate(() => processNextKickInQueue(botId));
}

/**
 * Add a kick operation to the bot's queue
 */
function queueKickOperation(botId: string, userId: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    if (!botQueues.has(botId)) {
      botQueues.set(botId, []);
    }

    const queue = botQueues.get(botId)!;
    queue.push({ userId, resolve, reject });

    // Start processing if bot is not currently busy
    if (!botProcessing.has(botId)) {
      botProcessing.add(botId);
      setImmediate(() => processNextKickInQueue(botId));
    }
  });
}
/**
 * Check if a cookie is valid by making a test request
 * @param cookie Cookie to test
 * @returns Boolean indicating if cookie is valid
 */
async function testCookie(cookie: string): Promise<boolean> {
  try {
    // Use noblox.js to validate the cookie
    const currentUser = await noblox.setCookie(cookie);
    return !!currentUser;
  } catch (error) {
    console.error('Cookie validation failed:', error);
    return false;
  }
}

/**
 * Get a valid cookie for a specific owner
 * @param owner Bot owner ID
 * @returns A valid cookie object or null if none available
 */
async function getValidCookie(
  lobbyOwnerId: string
): Promise<{ id: string; cookie: string } | null> {
  // Check cache first
  if (validCookieCache.has(lobbyOwnerId)) {
    const cachedCookie = validCookieCache.get(lobbyOwnerId);
    return cachedCookie || null;
  }

  // Get all cookies from database
  const cookies = await getDb().getBotCookies(lobbyOwnerId);
  // Test each cookie and find valid ones
  const validCookies: { id: string; cookie: string }[] = [];

  for (const cookie of cookies) {
    const isValid = await testCookie(cookie.cookie);
    if (isValid) {
      // Cache the first valid cookie
      if (!validCookieCache.has(lobbyOwnerId)) {
        validCookieCache.set(lobbyOwnerId, cookie);
      }
      validCookies.push(cookie);
    }
  }

  // Add valid cookies to the rotator
  if (validCookies.length > 0) {
    cookieRotator.addCookies(lobbyOwnerId, validCookies);
    return validCookieCache.get(lobbyOwnerId) || validCookies[0];
  }

  console.error(`No valid cookies found for ${lobbyOwnerId}`);
  return null;
}

/**
 * Set up event listener for friend requests for a specific owner
 * @param owner Owner ID to set up listener for
 */
async function setupFriendRequestListener(lobbyOwnerId: string): Promise<void> {
  // If there's already an active listener for this owner, don't create another
  if (activeFriendRequestListeners.has(lobbyOwnerId)) {
    return;
  }

  const cookie = await getValidCookie(lobbyOwnerId);

  if (!cookie) {
    console.error(`No valid cookies found for ${lobbyOwnerId}`);
    await sendDiscordNotification(`⚠️ No valid cookies found for bot ${lobbyOwnerId}`);

    // Try again in a minute
    setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
    return;
  }

  try {
    // Set up friend request event listener
    const friendRequestEvent = noblox.onFriendRequest({ session: cookie.cookie });

    // Store the event in our map
    activeFriendRequestListeners.set(lobbyOwnerId, friendRequestEvent);

    // Handle new friend requests
    friendRequestEvent.on('data', async function (userId: number) {
      try {
        if (userId) {
          const success = await executeWithCookieRetry(lobbyOwnerId, async (currentCookie) => {
            // Try to accept the friend request with internal retries
            await retryWithBackoff(
              async () => {
                await noblox.acceptFriendRequest(userId, undefined, {
                  session: currentCookie.cookie,
                });
              },
              3, // max retries for the operation itself
              3000 // initial delay of 3 seconds
            );
            return true;
          });

          if (!success) {
            console.error(
              `Failed to accept friend request from ${userId} for ${lobbyOwnerId} after trying multiple cookies`
            );
          }
        } else {
          console.error('Could not determine requester ID from data:', userId);
        }
      } catch (error) {
        console.error(`Failed to accept friend request for ${lobbyOwnerId}:`, error);
      }
    });

    // Handle errors
    friendRequestEvent.on('error', async function (err: Error) {
      console.error(`Friend request event error for ${lobbyOwnerId}:`, err.message);
      await sendDiscordNotification('friends down reconnecting');
      // If the listener errors out, remove it from active listeners
      if (activeFriendRequestListeners.has(lobbyOwnerId)) {
        activeFriendRequestListeners.delete(lobbyOwnerId);

        // Try to set up a new listener
        setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
      }
    });

    // Handle connection
    friendRequestEvent.on('connect', function () {
      console.log(`Friend request listener for ${lobbyOwnerId} connected`);
    });

    // Handle disconnection
    friendRequestEvent.on('close', async function (code?: number) {
      console.error(
        `Friend request listener for ${lobbyOwnerId} closed with code: ${code || 'unknown'}`
      );
      await sendDiscordNotification('friends down reconnecting');
      // If the listener closes, remove it from active listeners
      if (activeFriendRequestListeners.has(lobbyOwnerId)) {
        activeFriendRequestListeners.delete(lobbyOwnerId);

        // Try to set up a new listener
        setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
      }
    });

    // Handle final closed event (using type assertion since TypeScript doesn't recognize it)
    (friendRequestEvent as any).on('closed', async function () {
      console.log(`Friend request listener for ${lobbyOwnerId} fully closed`);
      await sendDiscordNotification('friends down reconnecting');
      if (activeFriendRequestListeners.has(lobbyOwnerId)) {
        activeFriendRequestListeners.delete(lobbyOwnerId);

        // Try to set up a new listener
        setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
      }
    });

    // Add cleanup method
    (friendRequestEvent as any).cleanup = function () {
      if (activeFriendRequestListeners.has(lobbyOwnerId)) {
        try {
          friendRequestEvent.close();
        } catch (err) {
          console.error(`Error closing friend request listener for ${lobbyOwnerId}:`, err);
        }
        activeFriendRequestListeners.delete(lobbyOwnerId);
      }
    };
  } catch (error) {
    console.error(`Failed to set up friend request listener for ${lobbyOwnerId}:`, error);
    await sendDiscordNotification(
      `❌ Failed to set up friend request listener for ${lobbyOwnerId}: ${error instanceof Error ? error.message : 'Unknown error'}`
    );

    // Try again in a minute
    setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
  }
}

/**
 * Set up friend request listeners for all owners
 */
async function setupAllFriendRequestListeners(): Promise<void> {
  try {
    const lobbyOwnersIds = await getLobbyOwners();
    // Process owners with controlled concurrency
    await concurrencyManager.processBatch(
      lobbyOwnersIds.map((bot) => bot.id),
      async (ownerId) => {
        const image = await axios
          .get(
            `https://thumbnails.roproxy.com/v1/users/avatar-headshot?size=180x180&format=png&userIds=${Number(ownerId)}`
          )
          .then((res) => res.data.data[0].imageUrl);
        await prisma.bot.update({ where: { id: ownerId }, data: { image } });
        return await setupFriendRequestListener(ownerId);
      }
    );
  } catch (error) {
    console.error('❌ Error setting up friend request listeners:', error);
    await sendDiscordNotification(
      `❌ Error setting up friend request listeners: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Check and refresh all listeners periodically
 */
function startListenerRefreshInterval(): void {
  // Check and refresh all listeners every hour
  setInterval(async () => {
    await setupAllFriendRequestListeners();
  }, 3600000); // 1 hour
}

/**
 * Clean all friends for all owners
 */
async function cleanFriends(): Promise<void> {
  try {
    const lobbyOwnersIds = await getLobbyOwners();

    // Clean all owners with controlled concurrency
    await concurrencyManager.processBatch(lobbyOwnersIds, async (owner) => {
      // Get a valid cookie
      const cookie = await getValidCookie(owner.id);
      if (!cookie) return; // No valid cookie found

      try {
        // Get all friends
        const friends = await noblox.getFriends(Number(owner.id), undefined, {
          session: cookie.cookie,
        });

        if (!friends.data || friends.data.length === 0) {
          return;
        }

        // Remove each friend
        for (const friend of friends.data) {
          try {
            await noblox.removeFriend(friend.id, undefined, { session: cookie.cookie });
          } catch (error) {
            console.error(`Failed to remove friend ${friend.id} from ${owner.id}:`, error);
          }
        }
      } catch (error) {
        // Remove the failed cookie
        cookieRotator.removeCookie(owner.id, cookie.id);
        console.error(`Failed to clean friends for ${owner.id}:`, error);
        await sendDiscordNotification(
          `❌ Failed to clean friends for ${owner.id}: ${error instanceof Error ? error.message : 'Unknown error'}`
        );

        // Remove from cache
        if (validCookieCache.get(owner.id)?.id === cookie.id) {
          validCookieCache.delete(owner.id);
        }
      }
    });
  } catch (error) {
    console.error('❌ Error cleaning friends:', error);
    await sendDiscordNotification(
      `❌ Error during friend cleanup: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Start the auto-clean interval for friends
 */
function startFriendCleanupInterval(): void {
  // Clean all friends every 30 minutes
  setInterval(async () => {
    try {
      await cleanFriends(); // No specific owner means clean all
    } catch (error) {
      console.error('❌ Critical error in friend cleanup interval:', error);
      // Try to send notification about the critical error
      try {
        await sendDiscordNotification(
          `⚠️ CRITICAL: Friend cleanup interval error: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      } catch (notifyError) {
        console.error('Failed to send notification about critical error:', notifyError);
      }
    }
  }, 1800000); // 30 minutes (1800000 ms)
}

/**
 * Helper function to execute an operation with cookie retry capabilities
 * Will try multiple cookies if the operation fails
 *
 * @param botId The bot ID to get cookies for
 * @param operation Function that performs the operation with a cookie
 * @param maxCookieAttempts Maximum number of different cookies to try
 * @returns Result of the operation or null if all attempts failed
 */
async function executeWithCookieRetry<T>(
  botId: string,
  operation: (cookie: { id: string; cookie: string }) => Promise<T>,
  maxCookieAttempts = 3
): Promise<T | null> {
  let cookieAttempts = 0;

  while (cookieAttempts < maxCookieAttempts) {
    // Get a valid cookie
    const cookie = await getValidCookie(botId);
    if (!cookie) return null; // No valid cookie found

    try {
      // Execute the operation
      return await operation(cookie);
    } catch (error) {
      // Remove the current cookie from cache to force getting a new one
      validCookieCache.delete(botId);
      cookieAttempts++;

      // If we've tried all available cookies, give up
      if (cookieAttempts >= maxCookieAttempts) {
        console.error(
          `Operation failed after trying ${maxCookieAttempts} different cookies for bot ${botId}`
        );
        return null;
      }
    }
  }

  return null;
}

async function checkBotInLobby(owner: Bot): Promise<void> {
  const result = await executeWithCookieRetry(owner.id, async (cookie) => {
    // Use retryWithBackoff for the API request
    const response = await retryWithBackoff(
      async () => {
        return await axios.get(
          `https://games.roblox.com/v1/games/${owner.placeId}/private-servers?cursor=&sortOrder=Desc&excludeFullGames=false`,
          {
            headers: {
              Cookie: `.ROBLOSECURITY=${cookie.cookie}`,
              Accept: 'application/json',
            },
          }
        );
      },
      3, // max retries for the operation itself
      3000 // initial delay of 3 seconds
    );

    // Check if bot is in any lobby by checking the players list
    let isBotInLobby = false;
    const botNumericId = Number(owner.id);

    for (const server of response.data.data) {
      // Check if the bot is in the players list of this server
      if (server.players && Array.isArray(server.players)) {
        isBotInLobby = server.players.some((player: { id: number }) => player.id === botNumericId);
        if (isBotInLobby) break; // Found the bot, no need to check other servers
      }
    }

    if (!isBotInLobby) {
      console.warn(`Lobby Check: Bot ${owner.id} IS NOT in the lobby of game ${owner.placeId}`);
      await sendDiscordNotification(
        `🚨 Lobby Check: Bot ${owner.id} NOT found in the lobby for game ${owner.placeId}! Initiating reconnect or requires check.`
      );
      await BotManager.getInstance().handleDisconnection(owner.id);
    }

    return true;
  });

  if (!result) {
    await sendDiscordNotification(
      `❌ Lobby Check: Error fetching status for ${owner.id} after trying multiple cookies`
    );
  }
}

function startLobbyStatusPolling(): void {
  setInterval(async () => {
    const lobbyOwners = await getLobbyOwners();
    for (const owner of lobbyOwners) {
      await checkBotInLobby(owner);
    }
  }, 600000); // 10 minutes
}

/**
 * Initialize the socials module
 * This should be called after BotManager is fully initialized
 */
export function initializeSocials(): void {
  // Prefetch lobby owners on initialization
  getLobbyOwners(true)
    .then(() => {
      setupAllFriendRequestListeners();
      startListenerRefreshInterval();
      startFriendCleanupInterval();
      cleanFriends(); // Initial cleanup
      startLobbyStatusPolling(); // Start the polling interval
    })
    .catch((error) => {
      console.error('❌ Failed to initialize socials module:', error);
      sendDiscordNotification(
        `❌ Failed to initialize socials module: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    });
}

/**
 * Send a friend request to a specific bot
 * @param botId Bot ID to send friend request to
 * @param targetUserId User ID to send friend request to
 * @returns Boolean indicating if friend request was sent
 */
async function sendFriendRequest(botId: string, targetUserId: string): Promise<boolean> {
  const result = await executeWithCookieRetry(botId, async (cookie) => {
    // Send friend request using noblox.js with internal retries
    await retryWithBackoff(
      async () => {
        await noblox.sendFriendRequest(Number(targetUserId), undefined, { session: cookie.cookie });
      },
      3, // max retries for the operation itself
      3000 // initial delay of 3 seconds
    );
    return true;
  });

  if (!result) {
    await sendDiscordNotification(
      `❌ Failed to send friend request to ${targetUserId} from ${botId} after trying multiple cookies`
    );
  }

  return result === true;
}

/**
 * Utility function to retry an operation with exponential backoff
 * @param operation The async operation to retry
 * @param maxRetries Maximum number of retries
 * @param initialDelay Initial delay in milliseconds
 * @returns Result of the operation
 */
async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries = 3,
  initialDelay = 1000,
  isRetriable: (error: any) => boolean = () => true
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (!isRetriable(error) || attempt === maxRetries - 1) {
        throw lastError;
      }

      // Calculate delay with exponential backoff
      const delay = initialDelay * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Timeout helper function
 * @param ms Timeout in milliseconds
 * @returns Promise that rejects after timeout
 */
const timeoutPromise = (ms: number): Promise<never> =>
  new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Operation timeout')), ms);
  });

/**
 * Check if an error is a network error that should be retried
 * @param error Error object to check
 * @returns boolean indicating if error is retriable
 */
const isNetworkError = (error: any): boolean => {
  if (!error) return false;
  const errorMessage = error.message || '';
  const errorCode = error.code || '';

  const retriableMessages = [
    'ECONNRESET',
    'ETIMEDOUT',
    'EHOSTUNREACH',
    'ECONNABORTED',
    'read ECONNRESET',
  ];
  const retriableErrorCodes = ['ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ECONNABORTED'];

  const isRetriable =
    retriableErrorCodes.includes(errorCode) ||
    retriableMessages.some((msg) => errorMessage.includes(msg));
  return isRetriable;
};

/**
 * Execute the actual kick operation (internal function)
 * @param botId Bot ID to perform the kick operation
 * @param targetUserId User ID to kick from the game
 */
async function executeKickOperation(botId: string, targetUserId: string): Promise<boolean> {
  const CONFIG = {
    TIMEOUT_MS: 10000,
    MAX_RETRIES: 3,
    OPERATION_DELAY: 2000,
  };

  /**
   * Handle errors that occur during block/unblock operations
   */
  const handleOperationError = (
    error: any,
    operationType: 'BLOCK' | 'UNBLOCK',
    attempt: number,
    userId: number
  ): { shouldReturn: boolean; success: boolean; isTimeout: boolean } => {
    const isTimeout = error instanceof Error && error.message === 'Operation timeout';
    const errorMsg = error instanceof Error ? error.message : String(error);

    if (isTimeout) {
      return { shouldReturn: false, success: false, isTimeout: true };
    }

    // Handle "already blocked" errors
    if (operationType === 'BLOCK' && errorMsg.includes('Target user already blocked')) {
      return { shouldReturn: true, success: true, isTimeout: false };
    }

    // Handle "not blocked" errors
    if (
      operationType === 'UNBLOCK' &&
      errorMsg.includes('Target user for unblock request is not currently blocked')
    ) {
      return { shouldReturn: true, success: true, isTimeout: false };
    }

    // Handle network errors
    if (isNetworkError(error)) {
      return { shouldReturn: false, success: false, isTimeout: false };
    }

    // Non-retriable error
    throw error;
  };

  /**
   * Execute a single operation (block/unblock) with retry logic
   */
  const executeOperationWithRetry = async (
    operation: () => Promise<void>,
    operationType: 'BLOCK' | 'UNBLOCK',
    userId: number
  ): Promise<boolean> => {
    for (let attempt = 1; attempt <= CONFIG.MAX_RETRIES; attempt++) {
      try {
        await Promise.race([operation(), timeoutPromise(CONFIG.TIMEOUT_MS)]);
        return true;
      } catch (error) {
        const result = handleOperationError(error, operationType, attempt, userId);

        if (result.shouldReturn) {
          return result.success;
        }

        if (attempt < CONFIG.MAX_RETRIES) {
          const delay = result.isTimeout ? 1000 : 1000 * Math.pow(2, attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
        } else {
          return false;
        }
      }
    }
    return false;
  };

  /**
   * Handle errors from the entire kick operation with notifications
   */
  const handleKickError = async (error: any): Promise<void> => {
    const errorMsg = error instanceof Error ? error.message : String(error);

    try {
      await sendDiscordNotification(`❌ Kick failed - User: ${targetUserId}, Bot: ${botId}`);
    } catch (webhookError) {
      // Still log to console for webhook errors
      console.error('Discord notification failed:', webhookError);
    }

    console.error(`💥 Kick operation failed for user ${targetUserId}:`, {
      error: errorMsg,
      code: (error as any)?.code,
    });
  };

  // Main execution logic
  try {
    await executeWithCookieRetry(botId, async (cookie) => {
      const userId = Number(targetUserId);
      const session = { session: cookie.cookie };

      // Step 1: Block user
      const blockSuccess = await executeOperationWithRetry(
        () => noblox.block(userId, 'apis.roblox.com', session),
        'BLOCK',
        userId
      );

      // Step 2: Wait between operations
      await new Promise((resolve) => setTimeout(resolve, CONFIG.OPERATION_DELAY));

      // Step 3: Unblock user
      const unblockSuccess = await executeOperationWithRetry(
        () => noblox.unblock(userId, 'apis.roblox.com', session),
        'UNBLOCK',
        userId
      );

      // Track the operation result for recovery purposes
      const userKey = `${botId}-${targetUserId}`;

      if (!blockSuccess || !unblockSuccess) {
        // If either operation failed, track for recovery
        const userInfo: BlockedUserInfo = {
          robloxUserId: targetUserId,
          botId,
          blockedAt: new Date(),
          reason: 'KICK_OPERATION',
          unblockAttempts: 0,
          shouldRemainBlocked: false,
        };

        // Only track if unblock failed (user might be stuck blocked)
        if (blockSuccess && !unblockSuccess) {
          pendingUnblocks.set(userKey, userInfo);
          scheduleUnblockRetry(userKey, userInfo);
        }
      } else {
        // Success - remove from pending if it was there
        pendingUnblocks.delete(userKey);
        clearUnblockRetry(userKey);
      }

      // No logs for final status
    });

    return true;
  } catch (error) {
    await handleKickError(error);
    return false;
  }
}

/**
 * Kick a player from the game with concurrency protection
 * @param botId Bot ID to perform the kick operation
 * @param targetUserId User ID to kick from the game
 */
async function kickPlayer(botId: string, targetUserId: string): Promise<boolean> {
  const result = await executeWithCookieRetry(botId, async (cookie) => {
    const block = await noblox.kickPlayer(Number(targetUserId), 'apis.roblox.com', { session: cookie.cookie });
    return block;
  });

  //test log
  console.log(`Kicked user ${targetUserId} from bot ${botId}`, result);

  return true;
}

/**
 * Get the thumbnail URLs for multiple assets
 * @param assetIds Array of Asset IDs to get thumbnails for
 * @returns Array of Thumbnail URLs in the same order as input assetIds (empty string if not found)
 */
async function getAssetThumbnails(assetIds: number[]): Promise<string[]> {
  // Create a Map to store results by assetId
  const thumbnailMap = new Map<number, string>();

  try {
    // Process in batches of 80 to respect API limits
    for (let i = 0; i < assetIds.length; i += 80) {
      const batch = assetIds.slice(i, i + 80);

      try {
        const { data } = await axios.get(
          `https://thumbnails.roproxy.com/v1/assets?assetIds=${batch.join(',')}&size=250x250&format=Png`
        );

        // Add all found thumbnails to the map
        data?.data?.forEach(({ targetId, imageUrl }: { targetId: number; imageUrl: string }) => {
          thumbnailMap.set(targetId, imageUrl);
        });
      } catch (batchError) {
        console.error(`Error fetching batch ${i} to ${i + 80}:`, batchError);
        // Continue with next batch despite error
      }
    }
  } catch (error) {
    console.error('Failed to get thumbnails:', error);
  }

  // Return results in same order as input assetIds
  return assetIds.map((id) => thumbnailMap.get(id) || '');
}

/**
 * Add a user to the permanent block list (for bot impersonators)
 * @param robloxUserId The Roblox user ID to permanently block
 * @param robloxUsername Optional username for logging
 */
function addPermanentlyBlockedUser(robloxUserId: string, robloxUsername?: string): void {
  permanentlyBlockedUsers.add(robloxUserId);
  console.log(
    `Added user ${robloxUserId}${robloxUsername ? ` (${robloxUsername})` : ''} to permanent block list`
  );
}

/**
 * Remove a user from the permanent block list
 * @param robloxUserId The Roblox user ID to remove from permanent block list
 */
function removePermanentlyBlockedUser(robloxUserId: string): void {
  permanentlyBlockedUsers.delete(robloxUserId);
  console.log(`Removed user ${robloxUserId} from permanent block list`);
}

/**
 * Check if a user is permanently blocked
 * @param robloxUserId The Roblox user ID to check
 * @returns True if the user should remain permanently blocked
 */
function isPermanentlyBlocked(robloxUserId: string): boolean {
  return permanentlyBlockedUsers.has(robloxUserId);
}

/**
 * Get all users currently pending unblock operations
 * @returns Array of blocked user information
 */
function getPendingUnblocks(): BlockedUserInfo[] {
  return Array.from(pendingUnblocks.values());
}

/**
 * Get all permanently blocked users
 * @returns Array of permanently blocked user IDs
 */
function getPermanentlyBlockedUsers(): string[] {
  return Array.from(permanentlyBlockedUsers);
}

/**
 * Manually retry unblock for a specific user
 * @param robloxUserId The Roblox user ID to retry unblock for
 * @param botId The bot ID to retry unblock on
 * @returns Promise resolving to success status
 */
async function manualRetryUnblock(robloxUserId: string, botId: string): Promise<boolean> {
  const userKey = `${botId}-${robloxUserId}`;
  const userInfo = pendingUnblocks.get(userKey);

  if (!userInfo) {
    console.warn(`No pending unblock found for user ${robloxUserId} on bot ${botId}`);
    return false;
  }

  try {
    await retryUnblockOperation(userKey, userInfo);
    return true;
  } catch (error) {
    console.error(`Manual retry unblock failed for user ${robloxUserId} on bot ${botId}:`, error);
    return false;
  }
}

/**
 * Recovery service that periodically checks for stuck users and attempts recovery
 */
async function runRecoveryService(): Promise<void> {
  try {
    const pendingUsers = getPendingUnblocks();

    if (pendingUsers.length === 0) {
      return;
    }

    console.log(`Recovery service: Found ${pendingUsers.length} users pending unblock`);

    // Check each pending user
    for (const userInfo of pendingUsers) {
      const userKey = `${userInfo.botId}-${userInfo.robloxUserId}`;

      // Skip if user should remain blocked
      if (userInfo.shouldRemainBlocked || isPermanentlyBlocked(userInfo.robloxUserId)) {
        pendingUnblocks.delete(userKey);
        clearUnblockRetry(userKey);
        continue;
      }

      // Check if user has been pending for too long (over 1 hour)
      const timePending = Date.now() - userInfo.blockedAt.getTime();
      const oneHour = 60 * 60 * 1000;

      if (timePending > oneHour && userInfo.unblockAttempts >= 5) {
        // Send alert for users stuck for over an hour
        try {
          await sendDiscordNotification(
            `⚠️ RECOVERY ALERT: User ${userInfo.robloxUserId} has been stuck blocked on bot ${userInfo.botId} for over 1 hour with ${userInfo.unblockAttempts} failed attempts.`
          );
        } catch (error) {
          console.error('Failed to send recovery alert:', error);
        }
      }
    }

    console.log(`Recovery service: Completed check for ${pendingUsers.length} users`);
  } catch (error) {
    console.error('Recovery service error:', error);
  }
}

/**
 * Start the recovery service
 */
function startRecoveryService(): void {
  if (recoveryServiceTimer) {
    console.warn('Recovery service is already running');
    return;
  }

  console.log('Starting blocked user recovery service...');

  // Run immediately, then every interval
  runRecoveryService();

  recoveryServiceTimer = setInterval(() => {
    runRecoveryService();
  }, RECOVERY_SERVICE_INTERVAL);

  console.log(`Recovery service started with ${RECOVERY_SERVICE_INTERVAL / 1000}s interval`);
}

/**
 * Stop the recovery service
 */
function stopRecoveryService(): void {
  if (recoveryServiceTimer) {
    clearInterval(recoveryServiceTimer);
    recoveryServiceTimer = null;
    console.log('Recovery service stopped');
  }
}

/**
 * Get recovery service status
 */
function getRecoveryServiceStatus(): {
  running: boolean;
  pendingCount: number;
  permanentlyBlockedCount: number;
} {
  return {
    running: recoveryServiceTimer !== null,
    pendingCount: pendingUnblocks.size,
    permanentlyBlockedCount: permanentlyBlockedUsers.size,
  };
}

/**
 * Force unblock a user by removing them from all tracking
 * @param robloxUserId The Roblox user ID to force unblock
 * @param botId Optional specific bot ID, if not provided removes from all bots
 */
function forceUnblockUser(robloxUserId: string, botId?: string): void {
  if (botId) {
    const userKey = `${botId}-${robloxUserId}`;
    pendingUnblocks.delete(userKey);
    clearUnblockRetry(userKey);
    console.log(`Force unblocked user ${robloxUserId} from bot ${botId}`);
  } else {
    // Remove from all bots
    const keysToRemove: string[] = [];
    for (const [key, userInfo] of pendingUnblocks.entries()) {
      if (userInfo.robloxUserId === robloxUserId) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach((key) => {
      pendingUnblocks.delete(key);
      clearUnblockRetry(key);
    });

    console.log(`Force unblocked user ${robloxUserId} from ${keysToRemove.length} bots`);
  }
}
// Export functions for testing and initialization
export {
  addPermanentlyBlockedUser,
  cleanFriends,
  forceUnblockUser,
  getAssetThumbnails,
  getLobbyOwners,
  getPendingUnblocks,
  getPermanentlyBlockedUsers,
  getRecoveryServiceStatus,
  isPermanentlyBlocked,
  kickPlayer,
  manualRetryUnblock,
  removePermanentlyBlockedUser,
  sendFriendRequest,
  setupFriendRequestListener,
  startRecoveryService,
  stopRecoveryService
};

