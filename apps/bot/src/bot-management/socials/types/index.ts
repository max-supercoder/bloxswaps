/**
 * Type definitions for the socials module
 * Contains all interfaces and types used across the socials system
 */

/**
 * Information about a blocked user for recovery tracking
 */
export interface BlockedUserInfo {
  robloxUserId: string;
  robloxUsername?: string;
  botId: string;
  blockedAt: Date;
  reason: 'KICK_OPERATION' | 'PERMANENT_BLOCK';
  unblockAttempts: number;
  lastUnblockAttempt?: Date;
  shouldRemainBlocked: boolean; // true for bot impersonators, false for kick operations
}

/**
 * Cookie information for authentication
 */
export interface CookieInfo {
  id: string;
  cookie: string;
}

/**
 * Recovery service status information
 */
export interface RecoveryServiceStatus {
  running: boolean;
  pendingCount: number;
  permanentlyBlockedCount: number;
}

/**
 * Configuration for operation retries
 */
export interface RetryConfig {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  operationDelay: number;
}

/**
 * Configuration for timeouts
 */
export interface TimeoutConfig {
  operation: number;
  friendRequestRetry: number;
}

/**
 * Configuration for intervals
 */
export interface IntervalConfig {
  friendCleanup: number;
  listenerRefresh: number;
  lobbyStatusPoll: number;
  recoveryService: number;
}

/**
 * Configuration for caching
 */
export interface CacheConfig {
  lobbyOwners: number;
  validCookies: number;
}

/**
 * Configuration for concurrency limits
 */
export interface ConcurrencyConfig {
  maxParallel: number;
  thumbnailBatchSize: number;
}

/**
 * Complete configuration object for the socials module
 */
export interface SocialsConfig {
  cache: CacheConfig;
  timeouts: TimeoutConfig;
  intervals: IntervalConfig;
  retry: RetryConfig;
  concurrency: ConcurrencyConfig;
}

/**
 * Error handling result for operations
 */
export interface OperationErrorResult {
  shouldReturn: boolean;
  success: boolean;
  isTimeout: boolean;
}

/**
 * Queue item for bot operations
 */
export interface BotQueueItem {
  userId: string;
  resolve: (result: boolean) => void;
  reject: (error: any) => void;
}

/**
 * Cache entry with timestamp
 */
export interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

/**
 * Friend request event listener type
 */
export interface FriendRequestListener {
  on: (event: string, handler: (...args: any[]) => void) => void;
  close: () => void;
  cleanup?: () => void;
}
