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
  listenerRefresh: number;
  lobbyStatusPoll: number;
  recoveryService: number;
}

export interface CacheConfig {
  lobbyOwners: number;
  validCookies: number;
}

export interface ConcurrencyConfig {
  maxParallel: number;
  thumbnailBatchSize: number;
  cleanupMaxParallel: number;
  unblockBatchSize: number;
  unblockBatchDelayMs: number;
}

export interface SocialsConfig {
  cache: CacheConfig;
  timeouts: TimeoutConfig;
  intervals: IntervalConfig;
  retry: RetryConfig;
  concurrency: ConcurrencyConfig;
}
