/**
 * Bot Management Constants
 */

export const BOT_CONNECTION_TIMEOUT_DURATION = 60 * 1000;

export const BOT_AUTO_INVENTORY_SYNC_INTERVAL = 60; // in minutes

// Maximum retries for bot inventory sync
export const BOT_INVENTORY_SYNC_MAX_RETRIES = 3;

// Active trade timeout in seconds - 2 minutes (prevents bot hostage)
export const TRADE_TIMEOUT = 120;

// Trade timeout check interval in seconds - every 5 seconds
export const TRADE_TIMEOUT_CHECK_INTERVAL = 5;

// Roblox API Rate Limits — confirmed from x-ratelimit-limit response headers is 20 but we're lowering below that
export const ROBLOX_BLOCK_RATE_LIMIT = 10; // requests per 60s window
export const ROBLOX_UNBLOCK_RATE_LIMIT = 60; // requests per minute
export const ROBLOX_BLOCK_DURATION = 0.5 * 60 * 1000; // 0.5 minutes in milliseconds
export const UNBLOCK_SCHEDULER_INTERVAL = 15000; // 15 seconds

export const SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED = 15;

export const LOBBY_CLEANING_INTERVAL = 15000;

export const BLOCK_WARN_MESSAGE = `Please leave to avoid getting blocked, you have ${SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED} seconds`;
