/**
 * Bot Management Constants
 */

// Maximum retries for bot inventory sync
export const BOT_INVENTORY_SYNC_MAX_RETRIES = 3;

// Active trade timeout in seconds - 2 minutes (prevents bot hostage)
export const TRADE_TIMEOUT = 120;

// Trade timeout check interval in seconds - every 5 seconds
export const TRADE_TIMEOUT_CHECK_INTERVAL = 5;