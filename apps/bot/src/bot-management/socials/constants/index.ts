/**
 * Constants and configuration for the socials module
 * Centralized configuration for timeouts, intervals, retry logic, etc.
 */

import type { SocialsConfig } from '../types/index.js';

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
    maxAttempts: 3,
    initialDelay: 1000, // 1 second
    maxDelay: 16 * 60 * 1000, // 16 minutes
    operationDelay: 2000, // 2 seconds between block/unblock
  },
  concurrency: {
    maxParallel: 3,
    thumbnailBatchSize: 80,
  },
} as const;

/**
 * Network error codes that should trigger retries
 */
export const RETRIABLE_ERROR_CODES = [
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ECONNABORTED',
] as const;

/**
 * Network error messages that should trigger retries
 */
export const RETRIABLE_ERROR_MESSAGES = [
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ECONNABORTED',
  'read ECONNRESET',
] as const;

/**
 * Roblox API endpoints
 */
export const ROBLOX_ENDPOINTS = {
  thumbnails: 'https://thumbnails.roproxy.com/v1/users/avatar-headshot',
  assetThumbnails: 'https://thumbnails.roproxy.com/v1/assets',
  privateServers: 'https://games.roblox.com/v1/games',
} as const;

/**
 * Default values for various operations
 */
export const DEFAULTS = {
  maxUnblockRetries: 5,
  oneHourMs: 60 * 60 * 1000,
  baseUnblockDelay: 60000, // 1 minute
  thumbnailSize: '180x180',
  assetThumbnailSize: '250x250',
} as const;

/**
 * Error messages for common scenarios
 */
export const ERROR_MESSAGES = {
  alreadyBlocked: 'Target user already blocked',
  notBlocked: 'Target user for unblock request is not currently blocked',
  operationTimeout: 'Operation timeout',
  noCookiesFound: 'No valid cookies found',
  maxRetriesExceeded: 'Max unblock retries exceeded',
} as const;

/**
 * Discord notification prefixes
 */
export const NOTIFICATION_PREFIXES = {
  error: '❌',
  warning: '⚠️',
  success: '✅',
  alert: '🚨',
  info: 'ℹ️',
} as const;
