import { BotManager } from "./bot.manager.js";
import { sendDiscordNotification } from "./utils/notify.js";
import noblox from 'noblox.js';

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
     * Get the next cookie for an owner using round-robin rotation
     */
    getNextCookie(owner: string): { id: string; cookie: string } | null {
        const cookies = this.ownerCookies.get(owner);
        if (!cookies || cookies.length === 0) return null;

        const currentIndex = this.currentIndexes.get(owner) || 0;
        const cookie = cookies[currentIndex];

        // Update index for next time
        this.currentIndexes.set(owner, (currentIndex + 1) % cookies.length);

        return cookie;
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
 * @returns Array of valid cookies
 */
async function getValidCookie(lobbyOwnerId: string): Promise<{ id: string, cookie: string }[]> {
    // Check cache first
    if (validCookieCache.has(lobbyOwnerId)) {
        const cachedCookie = validCookieCache.get(lobbyOwnerId);
        // Since we checked with has() first, we know cachedCookie exists
        return cachedCookie ? [cachedCookie] : [];
    }

    // Get all cookies from database
    const cookies = await getDb().getBotCookies(lobbyOwnerId);
    // Test each cookie and return valid ones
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
    }

    return validCookies;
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

    const validCookies = await getValidCookie(lobbyOwnerId);

    if (validCookies.length === 0) {
        console.error(`No valid cookies found for ${lobbyOwnerId}`);
        await sendDiscordNotification(`⚠️ No valid cookies found for bot ${lobbyOwnerId}`);

        // Try again in a minute
        setTimeout(() => setupFriendRequestListener(lobbyOwnerId), 60000);
        return;
    }

    // Get a cookie using rotation
    const cookie = cookieRotator.getNextCookie(lobbyOwnerId);
    if (!cookie) return;

    try {
        // Set up friend request event listener
        const friendRequestEvent = noblox.onFriendRequest();

        // Store the event in our map
        activeFriendRequestListeners.set(lobbyOwnerId, friendRequestEvent);

        // Handle new friend requests
        friendRequestEvent.on("data", async function (userId: number) {
            if (userId) {
                await noblox.acceptFriendRequest(userId);
            } else {
                console.error("Could not determine requester ID from data:", userId);
            }
        });

        // Handle errors
        friendRequestEvent.on("error", async function (err: any) {
            console.error(`Friend request event error for ${lobbyOwnerId}:`, err);

            // Remove the failed cookie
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
            await sendDiscordNotification(`⚠️ Friend request listener for ${lobbyOwnerId} failed. Attempting to recreate...`);
            setupFriendRequestListener(lobbyOwnerId);
        });

        // Cache the working cookie
        validCookieCache.set(lobbyOwnerId, cookie);
    } catch (error) {
        // Remove the failed cookie
        cookieRotator.removeCookie(lobbyOwnerId, cookie.id);
        console.error(`Failed to set up friend request listener for ${lobbyOwnerId}:`, error);

        // Remove from cache
        if (validCookieCache.get(lobbyOwnerId)?.id === cookie.id) {
            validCookieCache.delete(lobbyOwnerId);
        }

        // Send notification
        await sendDiscordNotification(`❌ Failed to set up friend request listener for ${lobbyOwnerId}`);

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
        console.log('🔄 Refreshing friend request listeners...');
        await setupAllFriendRequestListeners();
    }, 3600000); // 1 hour
}

/**
 * Clean all friends for all owners or a specific owner
 * @param specificOwner Optional owner ID to clean friends for. If not provided, cleans all owners.
 * @returns Number of friends removed
 */
async function cleanFriends(specificOwner?: string): Promise<number> {
    try {
        // If a specific owner is provided, clean just that owner
        if (specificOwner) {
            // Check if we already have a valid cookie in cache
            if (!validCookieCache.has(specificOwner)) {
                const validCookies = await getValidCookie(specificOwner);
                if (validCookies.length === 0) {
                    console.error(`No valid cookies found for ${specificOwner} to clean friends`);
                    return 0;
                }
            }

            // Get the cached cookie or a new one if needed
            const cookie = validCookieCache.get(specificOwner);
            if (!cookie) {
                console.error(`No valid cookie found in cache for ${specificOwner}`);
                return 0;
            }

            try {
                // Get all friends
                const friends = await noblox.getFriends(Number(specificOwner));

                if (!friends.data || friends.data.length === 0) {
                    return 0;
                }

                // Remove each friend
                let removedCount = 0;
                for (const friend of friends.data) {
                    try {
                        await noblox.removeFriend(friend.id);
                        removedCount++;
                    } catch (error) {
                        console.error(`Failed to remove friend ${friend.id} from ${specificOwner}:`, error);
                    }
                }

                return removedCount;
            } catch (error) {
                // Remove the failed cookie
                cookieRotator.removeCookie(specificOwner, cookie.id);
                console.error(`Failed to clean friends for ${specificOwner}:`, error);
                await sendDiscordNotification(`❌ Failed to clean friends for ${specificOwner}: ${error instanceof Error ? error.message : 'Unknown error'}`);

                // Remove from cache
                if (validCookieCache.get(specificOwner)?.id === cookie.id) {
                    validCookieCache.delete(specificOwner);
                }

                return 0;
            }
        }
        // Otherwise, clean all owners
        else {
            console.log(`🧹 Starting friend cleanup for all owners...`);
            const lobbyOwnersIds = await getLobbyOwners();

            // Clean all owners with controlled concurrency
            const results = await concurrencyManager.processBatch(
                lobbyOwnersIds,
                async (ownerId) => {
                    try {
                        return await cleanFriends(ownerId); // Recursive call with specific owner
                    } catch (ownerError) {
                        // Log error but continue with other owners
                        console.error(`Error cleaning friends for ${ownerId}:`, ownerError);
                        return 0;
                    }
                }
            );

            // Count total removed friends
            const totalRemoved = results.reduce((sum, count) => sum + count, 0);

            // Count owners with successful cleanups
            const successfulOwners = results.filter(count => count > 0).length;

            console.log(`✅ Friend cleanup complete. Removed ${totalRemoved} friends across ${successfulOwners}/${lobbyOwnersIds.length} bots.`);

            // Only send notification if we actually removed friends
            if (totalRemoved > 0) {
                await sendDiscordNotification(`🧹 Friend cleanup complete. Removed ${totalRemoved} friends across ${successfulOwners}/${lobbyOwnersIds.length} bots.`);
            }

            return totalRemoved;
        }
    } catch (error) {
        console.error('❌ Error cleaning friends:', error);
        await sendDiscordNotification(`❌ Error during friend cleanup: ${error instanceof Error ? error.message : 'Unknown error'}`);
        return 0;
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
 */
async function sendFriendRequest(botId: string, targetUserId: string): Promise<boolean> {
    // Check if we already have a valid cookie in cache
    if (!validCookieCache.has(botId)) {
        const validCookies = await getValidCookie(botId);
        if (validCookies.length === 0) {
            console.error(`No valid cookies found for ${botId}`);
            return false;
        }
    }

    // Get the cached cookie or a new one if needed
    const cookie = validCookieCache.get(botId);
    if (!cookie) {
        console.error(`No valid cookie found in cache for ${botId}`);
        return false;
    }

    try {
        // Send friend request using noblox.js
        await noblox.sendFriendRequest(Number(targetUserId));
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

// Export functions for testing and initialization
export {
    setupFriendRequestListener,
    sendFriendRequest,
    cleanFriends,
    getLobbyOwners
};
