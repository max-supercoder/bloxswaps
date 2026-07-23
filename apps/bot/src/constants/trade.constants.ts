export const AFFILIATE_COMMISSION_RATE = 0.1; // 10% of profit goes to affiliate

export const INVENTORY_DETAILS_BATCH_SIZE = 15;

// How often to re-pull the item catalog from a bot; storeItemDetails no-ops unless the item count changed.
export const ITEM_DETAILS_SYNC_INTERVAL_MS = 7 * 60 * 1000;

// Roblox "image unavailable" placeholder thumbnail hashes. Substring-matched — only the hash is stable in
// the signed CDN URL (host, token, expiry all rotate) wrapping it.
export const PLACEHOLDER_THUMBNAIL_HASHES = [
  "8bdcd57878e4ba66da6fad1b4c3b94f3",
] as const;

// Wall-clock budget for the user-inventory replace txn. Sized to absorb the
// per-user advisory-lock wait when concurrent syncs for the same user queue.
export const INVENTORY_SYNC_TX_TIMEOUT_MS = 15_000;

// Wall-clock budget for the completeBotTrade write txn. Sized to absorb event-loop
// stalls and DB contention that previously killed the default 5s Prisma window.
export const TRADE_COMPLETION_TX_TIMEOUT_MS = 20_000;
// Time to wait for a connection slot before giving up.
export const TRADE_COMPLETION_TX_MAX_WAIT_MS = 10_000;
// Backoff for retrying completeBotTrade on transient Prisma errors.
export const TRADE_COMPLETION_RETRY_DELAYS_MS = [250, 1000];

// How long the "user joined the game" cancel-block lives in redis before
// auto-expiring — matches the 15-min trade validity so a missed player_left
// can't block cancellation forever.
export const TRADE_JOINED_TTL_MS = 15 * 60 * 1000;

// Bullmq queue + retry config for the post-completion redis settlement.
// Decoupled from the trade event queue so a slow redis can't stall handlers,
// but retried so transient blips or worker restarts don't leak the settle.
export const TRADE_SETTLE_QUEUE_NAME = "bot-trade-settle";
// 10 attempts × exponential backoff (≈ 1s, 2s, 4s … 512s) covers transient
// redis issues without piling failures up for sustained outages.
export const TRADE_SETTLE_JOB_ATTEMPTS = 10;
export const TRADE_SETTLE_JOB_BACKOFF_MS = 1_000;

// Defers a player_left DB cancel so an in-flight completion for the leaver's leg lands first and the cancel no-ops.
export const PLAYER_LEFT_CANCEL_GRACE_MS = 10 * 1000;

// The settlement-journal delete round-trip is idempotent and runs off the trade critical path,
// so it gets a longer budget than TRADE_ACTION_TIMEOUT_MS - 10 seconds.
export const SETTLEMENT_REPLAY_DELETE_TIMEOUT_MS = 10 * 1000;

// Where settlementJournal.luau writes its entries — Delta's executor workspace on the device.
export const SETTLEMENT_JOURNAL_DEVICE_DIR =
  "/storage/emulated/0/Delta/Workspace/bloxswaps_settlements";
