/**
 * Bot Management Constants
 */

export const BOT_CONNECTION_TIMEOUT_DURATION = 60 * 1000;

// Bound the settlement-journal read so a wedged emulator can not hold the device lock - 10 seconds.
// Deliberately NOT applied to the bot lifecycle ops (connect/push/launch/cookie): those cross the
// internet to the emulator hosts and a tight cap there would fail bot startup fleet-wide.
export const ADB_COMMAND_TIMEOUT_MS = 10 * 1000;

// Max time an event handler may run before the per-bot queue abandons it and moves on - 15 seconds.
// A handler still running past this is wedged on an unresponsive bot; bailing fast frees the bot's serial queue.
export const HANDLER_TIMEOUT_MS = 15 * 1000;

// Trade-path bot round-trips (inventory checks, user messages, trade actions) fail fast so one
// unresponsive bot can't stack 30s waits and trip HANDLER_TIMEOUT_MS - 5 seconds
export const TRADE_ACTION_TIMEOUT_MS = 5 * 1000;

// Reads are idempotent, so a single slow emulator round-trip must not fail one outright. This is the
// difference between a stalled bot and a lost trade: completion settlement can't be verified without
// get_inventory_quantities, and throwing there aborts before completeBotTrade, stranding a leg whose
// items have already physically moved in-game - which PLAYER_LEFT then cancels.
export const BOT_READ_MAX_ATTEMPTS = 3;
export const BOT_READ_RETRY_DELAY_MS = 500;

// How often the websocket pings each bot to detect dead connections - 15 seconds (a silently-dead 1006 socket still reads OPEN, so this bounds detection latency)
export const WS_HEARTBEAT_INTERVAL = 15000;

// Consecutive missed pongs before a socket is terminated - 3, so a bot must be silent ~45s (not one 15s interval) before it is culled. A single slow pong from a busy or WAN-latent emulator no longer drops a live bot.
export const WS_MAX_MISSED_PONGS = 3;

// Cap inbound bot WS frames so a runaway message can't exhaust the bot service's memory - 16 MB (well above any inventory payload)
export const MAX_WS_PAYLOAD_BYTES = 16 * 1024 * 1024;

// A backed-up outbound socket means the bot isn't draining frames (unresponsive) - fail the send fast above this - 1 MB
export const MAX_WS_BACKPRESSURE_BYTES = 1024 * 1024;

// Maximum retries for bot inventory sync
export const BOT_INVENTORY_SYNC_MAX_RETRIES = 3;

// Reconnect attempt (1-indexed) from which a failed adb connect escalates to a full emulator power-cycle instead of just relaunching the app - two relaunches failing means the guest itself is likely wedged, which an app restart can't fix.
export const EMULATOR_REBOOT_ON_ATTEMPT = 3;

// A reconnect only clears the attempt counter once its socket has held this long - one that registers then drops sooner (a crash-looping app) stays a failed attempt, so the loop climbs to EMULATOR_REBOOT_ON_ATTEMPT and power-cycles instead of resetting on every flap - 20 seconds.
export const RECONNECT_STABLE_WINDOW_MS = 20 * 1000;

// A reconnect holding the reconnecting lock past this is hung (a launch slot that never freed, a timeout-less call) - the periodic check force-clears the lock so the bot retries instead of being skipped forever. Well above the worst-case attempt (emulator power-cycle + boot + WS wait) - 10 minutes.
export const RECONNECT_STUCK_TIMEOUT_MS = 10 * 60 * 1000;

// Overall budget for a power-cycled emulator to boot and expose adb again (we poll adb connect until the device is online) - MuMu guests take ~30-90s, so give headroom.
export const EMULATOR_RESTART_TIMEOUT_MS = 180 * 1000;

// Budget for the SSH call that triggers the host-side restart wrapper (checks MuMu adb-remote, shuts the guest down, relaunches) - separate from the adb boot-wait above.
export const EMULATOR_SSH_TIMEOUT_MS = 120 * 1000;

// Cap concurrent emulator power-cycles per host - 1. Cold-booting several Android guests at once hammers the host GPU/disk, and a restart is a last-ditch recovery, not a hot path.
export const MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST = 1;

// Host-side restart wrapper - setup-host.ps1 installs it at this exact path on every host, so it's fixed, not configurable.
export const EMULATOR_RESTART_WRAPPER_PATH =
  "C:\\bloxswaps\\restart-emulator.ps1";

// Active trade timeout constants (prevents bot hostage)
const MAX_TRADE_TIMEOUT = 120;
// Base trade timeout is randomized per trade in this range so the cutoff isn't a fixed, fingerprintable value
const BASE_TRADE_TIMEOUT_MIN = 30;
const BASE_TRADE_TIMEOUT_MAX = 40;
const SECONDS_PER_USER_ITEM = 8;
const SECONDS_PER_50_INVENTORY_ITEMS = 5;

export function calculateTradeTimeout(
  userItemCount: number,
  inventorySize: number,
): number {
  const baseTimeout =
    BASE_TRADE_TIMEOUT_MIN +
    Math.floor(
      Math.random() * (BASE_TRADE_TIMEOUT_MAX - BASE_TRADE_TIMEOUT_MIN + 1),
    );
  const itemTime = userItemCount * SECONDS_PER_USER_ITEM;
  const inventoryTime =
    Math.floor(inventorySize / 50) * SECONDS_PER_50_INVENTORY_ITEMS;
  return Math.min(baseTimeout + itemTime + inventoryTime, MAX_TRADE_TIMEOUT);
}

// block-user reports `3;w=60` in x-ratelimit-limit — 3 per 60s per account
export const ROBLOX_BLOCK_RATE_LIMIT = 3;
// unblock-user reports `50;w=60` in x-ratelimit-limit — 50 per 60s per account
export const ROBLOX_UNBLOCK_RATE_LIMIT = 50;
// unfriend reports `10;w=60` — per-account bucket, pace per bot
export const ROBLOX_UNFRIEND_RATE_LIMIT = 10;
export const ROBLOX_BLOCK_DURATION = 0.5 * 60 * 1000; // 0.5 minutes in milliseconds
export const UNBLOCK_SCHEDULER_INTERVAL = 15000; // 15 seconds
export const BLOCK_QUEUE_PROCESS_INTERVAL = 500;

export const SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED = 15;

export const LOBBY_CLEANING_INTERVAL = 10000;

// Lobby occupancy dead-man switch: the count expires after 3 missed 10s lobby reconciles - 30 seconds
export const LOBBY_COUNT_TTL_SECONDS = 30;

export const BLOCK_WARN_MESSAGE = `Please leave to avoid getting blocked, you have ${SECONDS_BEFORE_BLOCK_USER_IS_CONSIDERED} seconds`;
