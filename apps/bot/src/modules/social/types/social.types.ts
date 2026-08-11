/**
 * Type definitions for the socials module
 */

export interface CookieInfo {
  id: string;
  cookie: string;
}

export interface RetryConfig {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  operationDelay: number;
}

export interface TimeoutConfig {
  operation: number;
  friendRequestRetry: number;
}

export interface IntervalConfig {
  friendCleanup: number;
  friendRequestCleanup: number;
  friendRequestCleanupStagger: number;
  listenerRefresh: number;
  lobbyStatusPoll: number;
  recoveryService: number;
  pendingRequestSweep: number;
}

export interface CacheConfig {
  lobbyOwners: number;
  validCookies: number;
}

export interface ConcurrencyConfig {
  maxParallel: number;
  cleanupMaxParallel: number;
  cleanupBatchSize: number;
}

export interface SocialsConfig {
  cache: CacheConfig;
  timeouts: TimeoutConfig;
  intervals: IntervalConfig;
  retry: RetryConfig;
  concurrency: ConcurrencyConfig;
}
