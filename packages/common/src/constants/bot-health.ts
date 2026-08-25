// Fleet health thresholds the bot enforces and botops reads back — promoted verbatim, names and all.

// --- from apps/bot/src/constants/bot.constants.ts ---

// How often the websocket pings each bot to detect dead connections - 15 seconds (a silently-dead 1006 socket still reads OPEN, so this bounds detection latency)
export const WS_HEARTBEAT_INTERVAL = 15000;

// Consecutive missed pongs before a socket is terminated - 3, so a bot must be silent ~45s (not one 15s interval) before it is culled. A single slow pong from a busy or WAN-latent emulator no longer drops a live bot.
export const WS_MAX_MISSED_PONGS = 3;

// Lobby occupancy dead-man switch: the count expires after 3 missed 10s lobby reconciles - 30 seconds
export const LOBBY_COUNT_TTL_SECONDS = 30;

// Active trade timeout constants (prevents bot hostage) - the ceiling calculateTradeTimeout clamps to, in seconds
export const MAX_TRADE_TIMEOUT = 180;

// Reconnect attempt (1-indexed) from which a failed adb connect escalates to a full emulator power-cycle instead of just relaunching the app - two relaunches failing means the guest itself is likely wedged, which an app restart can't fix.
export const EMULATOR_REBOOT_ON_ATTEMPT = 3;

// Consecutive power-cycles before the loop stops escalating and alerts instead - a guest that is still
// dead after this many cold boots has a fault a reboot cannot clear, and each escalation holds its
// host's single restart slot, starving every other bot on that host.
export const MAX_EMULATOR_ESCALATIONS = 3;

// Overall budget for a power-cycled emulator to boot and expose adb again (we poll adb connect until the device is online) - MuMu guests take ~30-90s, so give headroom.
export const EMULATOR_RESTART_TIMEOUT_MS = 180 * 1000;

// Cap concurrent emulator power-cycles per host - 1. Cold-booting several Android guests at once hammers the host GPU/disk, and a restart is a last-ditch recovery, not a hot path.
export const MAX_CONCURRENT_EMULATOR_RESTARTS_PER_HOST = 1;

// Highest MuMu instance index a host is provisioned for - 127. MuMu enforces no ceiling; this sizes the adb firewall rule (ports are 16384 + 32*index) and is mirrored in mumu-common.ps1, which cannot import it.
export const MAX_EMULATOR_INDEX = 127;

// Each MuMu instance owns a 32-port adb block starting at 16384 + 32*index. The DB stores the block's first port as a bot's adb_port, and MuMu falls back to a later port in the same block when that one is busy - so any port inside a block belongs to that block's instance. Mirrored in mumu-common.ps1, which cannot import these.
export const EMULATOR_ADB_PORT_BASE = 16384;
export const EMULATOR_ADB_PORT_STRIDE = 32;

// block-user reports `3;w=60` in x-ratelimit-limit — 3 per 60s per account
export const ROBLOX_BLOCK_RATE_LIMIT = 3;
// unblock-user reports `50;w=60` in x-ratelimit-limit — 50 per 60s per account
export const ROBLOX_UNBLOCK_RATE_LIMIT = 50;
// unfriend reports `10;w=60` — per-account bucket, pace per bot
export const ROBLOX_UNFRIEND_RATE_LIMIT = 10;
// decline-friend-request reports `10;w=60` — same per-account bucket as unfriend
export const ROBLOX_DECLINE_FRIEND_REQUEST_RATE_LIMIT = 10;

// Only decline requests older than this, so a login challenge still in flight is never swept away.
export const STALE_FRIEND_REQUEST_AGE_MS = 60 * 60 * 1000;

// Pages of pending requests one cleanup pass reads per bot - 10, past which a pass cannot decline what it finds anyway at 10 a minute
export const FRIEND_REQUEST_SWEEP_MAX_PAGES = 10;

// --- from apps/bot/src/modules/social/constants/social.constants.ts ---

// Roblox caps friends and blocks at 1000 per account.
export const ACCOUNT_LIST_LIMIT = 1000;

// Once a friends/blocklist passes 50% of the cap, scheduled cleanup escalates to
// an unconditional sweep (ignores active-trade / banned exemptions) to reclaim room.
export const LIST_CLEANUP_THRESHOLD = ACCOUNT_LIST_LIMIT / 2;

// --- read model: the bot:state:<botId> hash ---

// Dead-man switch on a bot's whole snapshot hash, refreshed on every write - 90 seconds, the same TTL bots:live carries, so a dead bot service expires the console's read model instead of leaving a stale fleet on screen.
export const BOT_STATE_TTL_SECONDS = 90;

// What Bot.ip carries when no host owns the bot - the column is non-nullable and this is its Prisma
// default, so unwiring resets to it. A bot wearing it has no emulator: it is not a host, and the
// reconnect loop has nothing to dial.
export const UNWIRED_BOT_IP = "127.0.0.1";
