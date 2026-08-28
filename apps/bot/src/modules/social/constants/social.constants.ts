/**
 * Constants and configuration for the socials module
 * Centralized configuration for timeouts, intervals, retry logic, etc.
 */

import type { SocialsConfig } from "../types/social.types";

// How many consecutive lobby checks must say "not in lobby" before the bot is
// restarted. A restart drops the socket, and the lobby owner is the only bot
// that can scan an inventory, so every scan and every leg on that lobby fails
// while it comes back - about 43 seconds. Two readings ten minutes apart is a
// bot that is genuinely gone, not a bot Roblox happened not to list.
export const LOBBY_CHECK_MISSES_BEFORE_RESTART = 2;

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
    friendRequestCleanup: 24 * 60 * 60 * 1000, // 1 day
    friendRequestCleanupStagger: 15 * 60 * 1000, // 15 minutes
    listenerRefresh: 60 * 60 * 1000, // 1 hour
    lobbyStatusPoll: 10 * 60 * 1000, // 10 minutes
    recoveryService: 5 * 60 * 1000, // 5 minutes
    // Fallback for a notification socket that stopped delivering - 30 seconds. One read per lobby
    // owner per tick against a 100-per-60s per-account bucket, so this sits at 2/min with room to
    // spare, while keeping a trader waiting on a friend accept inside half a minute.
    pendingRequestSweep: 30 * 1000,
  },
  retry: {
    maxAttempts: 10,
    initialDelay: 1000, // 1 second
    maxDelay: 12 * 60 * 1000, // 12 minutes
    operationDelay: 2000, // 2 seconds between block/unblock
  },
  concurrency: {
    maxParallel: 3,
    // Sweep this many bots at once. Roblox's unfriend/unblock limits are per-account, so parallel bots
    // share no budget — cleanupBatchSize paces each bot within its own limit. Serial (1) couldn't keep
    // up: a paced friend sweep is ~20min/bot, so one-at-a-time meant a ~10h fleet cycle.
    cleanupMaxParallel: 10,
    // Per-item Roblox ops (unfriend/unblock) run in small batches, paced to each endpoint's own limit
    cleanupBatchSize: 2,
  },
} as const;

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
