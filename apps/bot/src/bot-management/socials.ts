import { BotManager } from "./bot.manager.js";
import { sendDiscordNotification } from "./utils/notify.js";
import noblox from 'noblox.js';
import axios from 'axios';
import { prisma } from '@bloxswaps/database';
// Cache for valid cookies to avoid unnecessary DB queries
const validCookieCache = new Map<string, { id: string, cookie: string }>();

// Map to keep track of active friend request listeners
const activeFriendRequestListeners = new Map<string, any>();

// Cache for lobby owners to avoid repetitive DB queries
let lobbyOwnersCache: string[] = [];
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
async function getLobbyOwners(forceRefresh = false): Promise<string[]> {
    const now = Date.now();

    // Return cached value if it's still valid and not forcing refresh
    if (!forceRefresh &&
        lobbyOwnersCache.length > 0 &&
        (now - lastLobbyOwnersFetch) < LOBBY_OWNERS_CACHE_TTL) {
        return lobbyOwnersCache;
    }

    // Fetch fresh data from DB
    try {
        const lobbyOwnersIds = await getDb().getLobbyOwner();
        lobbyOwnersCache = lobbyOwnersIds;
        lastLobbyOwnersFetch = now;
        return lobbyOwnersIds;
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
        const filteredCookies = cookies.filter(cookie => cookie.id !== cookieId);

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
    constructor(private maxConcurrent: number = 3) { }

    /**
     * Process an array of items with controlled concurrency
     * @param items Array of items to process
     * @param processFn Function to process each item
     * @returns Array of results
     */
    async processBatch<T, R>(
        items: T[],
        processFn: (item: T) => Promise<R>
    ): Promise<R[]> {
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
async function getValidCookie(lobbyOwnerId: string): Promise<{ id: string, cookie: string } | null> {
    // Check cache first
    if (validCookieCache.has(lobbyOwnerId)) {
        const cachedCookie = validCookieCache.get(lobbyOwnerId);
        return cachedCookie || null;
    }

    // Get all cookies from database
    const cookies = await getDb().getBotCookies(lobbyOwnerId);
    // Test each cookie and find valid ones
    const validCookies: { id: string, cookie: string }[] = [];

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
        friendRequestEvent.on("data", async function (userId: number) {
            try {
                if (userId) {
                    await noblox.acceptFriendRequest(userId, { session: cookie.cookie });
                } else {
                    console.error("Could not determine requester ID from data:", userId);
                }
            } catch (error: unknown) {
                console.error(`Failed to accept friend request for ${lobbyOwnerId}:`, error);

                // Handle WebSocket errors and other failures
                if (error instanceof Error && error.message.includes('WebSocket closed with status code: 1006')) {
                    console.log(`Detected WebSocket 1006 error for ${lobbyOwnerId}, initiating immediate reconnection`);

                    // Remove the failed cookie
                    cookieRotator.removeCookie(lobbyOwnerId, cookie.id);

                    // Remove from cache
                    if (validCookieCache.get(lobbyOwnerId)?.id === cookie.id) {
                        validCookieCache.delete(lobbyOwnerId);
                    }

                    // Close and cleanup this listener
                    if (activeFriendRequestListeners.has(lobbyOwnerId)) {
                        activeFriendRequestListeners.get(lobbyOwnerId).removeAllListeners();
                        activeFriendRequestListeners.delete(lobbyOwnerId);
                    }

                    // Send notification about the specific error
                    await sendDiscordNotification(`⚠️ WebSocket 1006 error detected for ${lobbyOwnerId}. Initiating immediate reconnection...`);

                    // Immediate reconnection
                    await setupFriendRequestListener(lobbyOwnerId);
                    return;
                }

                // Handle other errors
                cookieRotator.removeCookie(lobbyOwnerId, cookie.id);

                // Remove from cache
                if (validCookieCache.get(lobbyOwnerId)?.id === cookie.id) {
                    validCookieCache.delete(lobbyOwnerId);
                }

                // Close this listener
                if (activeFriendRequestListeners.has(lobbyOwnerId)) {
                    activeFriendRequestListeners.get(lobbyOwnerId).removeAllListeners();
                    activeFriendRequestListeners.delete(lobbyOwnerId);
                }

                // Try to set up a new listener with a different cookie
                await sendDiscordNotification(`⚠️ Friend request listener for ${lobbyOwnerId} failed with error: ${error instanceof Error ? error.message : 'Unknown error'} Attempting to recreate...`);
                await setupFriendRequestListener(lobbyOwnerId);
            }
        });

        // Handle errors
        friendRequestEvent.on("error", async function (err: Error) {
            console.error(`Friend request event error for ${lobbyOwnerId}:`, err.message);
            // Commenting out duplicate reconnection logic since it's now in the data handler
            /*
            // Specifically handle WebSocket 1006 error
            if (err.message.includes('WebSocket closed with status code: 1006')) {
                console.log(`Detected WebSocket 1006 error for ${lobbyOwnerId}, initiating immediate reconnection`);

                // Remove the failed cookie
                cookieRotator.removeCookie(lobbyOwnerId, cookie.id);

                // Remove from cache
                if (validCookieCache.get(lobbyOwnerId)?.id === cookie.id) {
                    validCookieCache.delete(lobbyOwnerId);
                }

                // Close and cleanup this listener
                if (activeFriendRequestListeners.has(lobbyOwnerId)) {
                    activeFriendRequestListeners.get(lobbyOwnerId).removeAllListeners();
                    activeFriendRequestListeners.delete(lobbyOwnerId);
                }

                // Send notification about the specific error
                await sendDiscordNotification(`⚠️ WebSocket 1006 error detected for ${lobbyOwnerId}. Initiating immediate reconnection...`);

                // Immediate reconnection
                await setupFriendRequestListener(lobbyOwnerId);
                return;
            }

            // Handle other errors
            cookieRotator.removeCookie(lobbyOwnerId, cookie.id);

            // Remove from cache
            if (validCookieCache.get(lobbyOwnerId)?.id === cookie.id) {
                validCookieCache.delete(lobbyOwnerId);
            }

            // Close this listener
            if (activeFriendRequestListeners.has(lobbyOwnerId)) {
                activeFriendRequestListeners.get(lobbyOwnerId).removeAllListeners();
                activeFriendRequestListeners.delete(lobbyOwnerId);
            }

            // Try to set up a new listener with a different cookie
            await sendDiscordNotification(`⚠️ Friend request listener for ${lobbyOwnerId} failed with error: ${err.message}. Attempting to recreate...`);
            await setupFriendRequestListener(lobbyOwnerId);
            */
        });

        // Handle disconnection
        friendRequestEvent.on("close", async function (code?: number) {
            console.error(`Friend request listener for ${lobbyOwnerId} closed with code: ${code || 'unknown'}`);
            // Commenting out duplicate reconnection logic since it's now in the data handler
            /*
            // Remove from active listeners
            if (activeFriendRequestListeners.has(lobbyOwnerId)) {
                activeFriendRequestListeners.get(lobbyOwnerId).removeAllListeners();
                activeFriendRequestListeners.delete(lobbyOwnerId);
            }

            // Send notification about the disconnection
            await sendDiscordNotification(`⚠️ Friend request listener for ${lobbyOwnerId} closed with code ${code || 'unknown'}. Attempting to recreate...`);

            // For all close events, attempt reconnection after a delay
            setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
            */
        });

        // Cache already happens in getValidCookie
    } catch (error) {
        // Remove the failed cookie
        cookieRotator.removeCookie(lobbyOwnerId, cookie.id);
        console.error(`Failed to set up friend request listener for ${lobbyOwnerId}:`, error);

        // Remove from cache
        if (validCookieCache.get(lobbyOwnerId)?.id === cookie.id) {
            validCookieCache.delete(lobbyOwnerId);
        }

        // Send notification
        await sendDiscordNotification(`❌ Failed to set up friend request listener for ${lobbyOwnerId}: ${error instanceof Error ? error.message : 'Unknown error'}`);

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
            lobbyOwnersIds,
            async (ownerId) => {
                const image = await axios.get(`https://thumbnails.roproxy.com/v1/users/avatar-headshot?size=180x180&format=png&userIds=${Number(ownerId)}`).then(res => res.data.data[0].imageUrl);
                await prisma.bot.update({ where: { id: ownerId }, data: { image } });
                return await setupFriendRequestListener(ownerId);
            }
        );
    } catch (error) {
        console.error('❌ Error setting up friend request listeners:', error);
        await sendDiscordNotification(`❌ Error setting up friend request listeners: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
        await concurrencyManager.processBatch(
            lobbyOwnersIds,
            async (ownerId) => {
                // Get a valid cookie
                const cookie = await getValidCookie(ownerId);
                if (!cookie) return; // No valid cookie found

                try {
                    // Get all friends
                    const friends = await noblox.getFriends(Number(ownerId), { session: cookie.cookie });

                    if (!friends.data || friends.data.length === 0) {
                        return;
                    }

                    // Remove each friend
                    for (const friend of friends.data) {
                        try {
                            await noblox.removeFriend(friend.id, { session: cookie.cookie });
                        } catch (error) {
                            console.error(`Failed to remove friend ${friend.id} from ${ownerId}:`, error);
                        }
                    }

                } catch (error) {
                    // Remove the failed cookie
                    cookieRotator.removeCookie(ownerId, cookie.id);
                    console.error(`Failed to clean friends for ${ownerId}:`, error);
                    await sendDiscordNotification(`❌ Failed to clean friends for ${ownerId}: ${error instanceof Error ? error.message : 'Unknown error'}`);

                    // Remove from cache
                    if (validCookieCache.get(ownerId)?.id === cookie.id) {
                        validCookieCache.delete(ownerId);
                    }
                }
            }
        );
    } catch (error) {
        console.error('❌ Error cleaning friends:', error);
        await sendDiscordNotification(`❌ Error during friend cleanup: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
                await sendDiscordNotification(`⚠️ CRITICAL: Friend cleanup interval error: ${error instanceof Error ? error.message : 'Unknown error'}`);
            } catch (notifyError) {
                console.error('Failed to send notification about critical error:', notifyError);
            }
        }
    }, 1800000); // 30 minutes (1800000 ms)
}

/**
 * Initialize the socials module
 * This should be called after BotManager is fully initialized
 */
export function initializeSocials(): void {
    // Prefetch lobby owners on initialization
    getLobbyOwners(true).then(() => {
        setupAllFriendRequestListeners();
        startListenerRefreshInterval();
        startFriendCleanupInterval();

        cleanFriends(); // Initial cleanup
    }).catch(error => {
        console.error('❌ Failed to initialize socials module:', error);
        sendDiscordNotification(`❌ Failed to initialize socials module: ${error instanceof Error ? error.message : 'Unknown error'}`);
    });
}

/**
 * Send a friend request to a specific bot
 * @param botId Bot ID to send friend request to
 * @param targetUserId User ID to send friend request to
 * @returns Boolean indicating if friend request was sent
 */
async function sendFriendRequest(botId: string, targetUserId: string): Promise<boolean> {
    // Get a valid cookie
    const cookie = await getValidCookie(botId);
    if (!cookie) return false; // No valid cookie found

    try {
        // Send friend request using noblox.js
        await noblox.sendFriendRequest(Number(targetUserId), { session: cookie.cookie });
        return true;
    } catch (error) {
        // Remove the failed cookie
        cookieRotator.removeCookie(botId, cookie.id);
        console.error(`Failed to send friend request using cookie ${cookie.id}:`, error);
        await sendDiscordNotification(`❌ Failed to send friend request to ${targetUserId} from ${botId}: ${error instanceof Error ? error.message : 'Unknown error'}`);

        // Remove from cache
        if (validCookieCache.get(botId)?.id === cookie.id) {
            validCookieCache.delete(botId);
        }
    }

    return false;
}

/**
 * Get blocked users for a specific bot
 * @param botId Bot ID to get blocked users for
 * @returns Array of blocked user IDs
 */
/*async function getBlockedUsers(botId: string): Promise<number[]> {
    const cookie = validCookieCache.get(botId);
    if (!cookie) {
        console.error(`No valid cookie found in cache for ${botId}`);
        return [];
    }

    const blockedUsers = await noblox.getBlockedUsers();
    return blockedUsers.data.blockedUserIds;
}
*/

/**
 * Kick a player from the game
 * @param botId Bot ID to kick the player from
 * @param targetUserId User ID to kick
 */
async function kickPlayer(botId: string, targetUserId: string): Promise<boolean> {
    try {
        // Get a valid cookie
        const cookie = await getValidCookie(botId);
        if (!cookie) return false; // No valid cookie found

        // Kick the player using block and immediate unblock
        await noblox.block(Number(targetUserId), { session: cookie.cookie });
        await noblox.unblock(Number(targetUserId), { session: cookie.cookie });
        return true;
    } catch (error) {
        console.error(`Failed to kick player ${targetUserId} from ${botId}:`, error);
        return false;
    }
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
                const { data } = await axios.get(`https://thumbnails.roproxy.com/v1/assets?assetIds=${batch.join(',')}&size=250x250&format=Png`);

                // Add all found thumbnails to the map
                data?.data?.forEach(({ targetId, imageUrl }: { targetId: number, imageUrl: string }) => {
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
    return assetIds.map(id => thumbnailMap.get(id) || "");
}

// Export functions for testing and initialization
export {
    setupFriendRequestListener,
    sendFriendRequest,
    cleanFriends,
    getLobbyOwners,
    kickPlayer,
    getAssetThumbnails
}; 