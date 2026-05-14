/**
 * Constants and configuration for the socials module
 * Centralized configuration for timeouts, intervals, retry logic, etc.
 */

import type { SocialsConfig } from "../types/social.types";

/**
 * Main configuration object for the socials module
 * All timing values are in milliseconds
 */
export const SOCIALS_CONFIG: SocialsConfig = {
  cache: {
    lobbyOwners: 10 * 60 * 1000, // 10 minutes
    validCookies: 5 * 60 * 1000, // 5 minutes
  },
  timeouts: {
    operation: 10000, // 10 seconds
    friendRequestRetry: 60000, // 1 minute
  },
  intervals: {
    friendCleanup: 30 * 60 * 1000, // 30 minutes
    listenerRefresh: 60 * 60 * 1000, // 1 hour
    lobbyStatusPoll: 10 * 60 * 1000, // 10 minutes
    recoveryService: 5 * 60 * 1000, // 5 minutes
  },
  retry: {
    maxAttempts: 10,
    initialDelay: 1000, // 1 second
    maxDelay: 12 * 60 * 1000, // 12 minutes
    operationDelay: 2000, // 2 seconds between block/unblock
  },
  concurrency: {
    maxParallel: 3,
    // Cleanup gets ~half of maxParallel so live trading isn't affected
    cleanupMaxParallel: 1,
    // Per-item Roblox ops (unfriend/unblock) run in small paced batches to avoid rate limits
    cleanupBatchSize: 2,
    cleanupBatchDelayMs: 1500,
  },
} as const;

// Roblox caps friends and blocks at 1000 per account.
export const ACCOUNT_LIST_LIMIT = 1000;

// Once a friends/blocklist passes 50% of the cap, scheduled cleanup escalates to
// an unconditional sweep (ignores active-trade / banned exemptions) to reclaim room.
export const LIST_CLEANUP_THRESHOLD = ACCOUNT_LIST_LIMIT / 2;

/**
 * Network error codes that should trigger retries
 */
export const RETRIABLE_ERROR_CODES = [
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ECONNABORTED",
] as const;

/**
 * Network error messages that should trigger retries
 */
export const RETRIABLE_ERROR_MESSAGES = [
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ECONNABORTED",
  "read ECONNRESET",
] as const;

/**
 * Default values for various operations
 */
export const DEFAULTS = {
  maxUnblockRetries: 5,
  oneHourMs: 60 * 60 * 1000,
  baseUnblockDelay: 60000, // 1 minute
} as const;

/**
 * Discord notification prefixes
 */
export const NOTIFICATION_PREFIXES = {
  error: "❌",
  warning: "⚠️",
  success: "✅",
  alert: "🚨",
  info: "ℹ️",
} as const;
