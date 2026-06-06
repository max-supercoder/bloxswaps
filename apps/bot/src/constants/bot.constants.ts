/**
 * Bot Management Constants
 */

export const BOT_CONNECTION_TIMEOUT_DURATION = 60 * 1000;

// How often the websocket pings each bot to detect dead connections - 30 seconds
export const WS_HEARTBEAT_INTERVAL = 30000;

// Grace period after a bot's socket closes before we tear down its session. The
// Lua client reconnects its WebSocket on drop, so this avoids a needless ADB
// game relaunch for brief blips - 20 seconds covers several Lua reconnect attempts
export const WS_RECONNECT_GRACE_PERIOD = 20000;

// Maximum retries for bot inventory sync
export const BOT_INVENTORY_SYNC_MAX_RETRIES = 3;

// Active trade timeout constants (prevents bot hostage)
const MAX_TRADE_TIMEOUT = 120;
const BASE_TRADE_TIMEOUT = 20;
const SECONDS_PER_USER_ITEM = 8;
const SECONDS_PER_50_INVENTORY_ITEMS = 5;

export function calculateTradeTimeout(
  userItemCount: number,
  inventorySize: number,
): number {
  const itemTime = userItemCount * SECONDS_PER_USER_ITEM;
  const inventoryTime =
    Math.floor(inventorySize / 50) * SECONDS_PER_50_INVENTORY_ITEMS;
  return Math.min(
    BASE_TRADE_TIMEOUT + itemTime + inventoryTime,
    MAX_TRADE_TIMEOUT,
  );
}

// Roblox API Rate Limits — confirmed from x-ratelimit-limit response headers is 20 but we're lowering below that
export const ROBLOX_BLOCK_RATE_LIMIT = 20; // requests per 60s window
export const ROBLOX_UNBLOCK_RATE_LIMIT = 60; // requests per minute
export const ROBLOX_BLOCK_DURATION = 0.5 * 60 * 1000; // 0.5 minutes in milliseconds
export const UNBLOCK_SCHEDULER_INTERVAL = 15000; // 15 seconds
export const BLOCK_QUEUE_PROCESS_INTERVAL = 500;

export const SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED = 15;

export const LOBBY_CLEANING_INTERVAL = 10000;

export const BLOCK_WARN_MESSAGE = `Please leave to avoid getting blocked, you have ${SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED} seconds`;
