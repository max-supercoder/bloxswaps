// If a cleanup attempt fails, try to clean up again 10 seconds later
export const TRADE_CLEANUP_JOB_BACKOFF_MS = 10 * 1000;

// The initial cleanup window a fresh trade gets before any leg completes; the bot bumps it out as legs finish
export const TRADE_CLEANUP_BASE_EXPIRY_MS = 10 * 60 * 1000;

// Random extra delay (0–60s) added on top of the cleanup window so trades created in a burst don't all expire on the same tick and hit the DB together
export const TRADE_CLEANUP_JITTER_MS = 60 * 1000;

// The receive items value threshold at which we require a user to import their inventory before trading
export const INVENTORY_VERIFY_THRESHOLD = 1000;

// Minimum cooldown after a user-initiated cancellation
export const TRADE_CANCELLATION_MIN_COOLDOWN_SECONDS = 60;

// Maximum cooldown after repeated cancellations
export const TRADE_CANCELLATION_MAX_COOLDOWN_SECONDS = 10 * 60;

// Extra cooldown added per additional cancellation in the lookback window
export const TRADE_CANCELLATION_EXTRA_SECONDS_PER_CANCELLATION = 30;

// Lookback window for counting frequent user-initiated cancellations
export const TRADE_CANCELLATION_LOOKBACK_SECONDS = 30 * 60;

// The number of MS before the DB transaction to create a trade times out
export const TRADE_TRANSACTION_TIMEOUT_MS = 10000;

// Trades whose create transaction exceeds this duration are logged for diagnostics
export const SLOW_TRADE_TX_LOG_THRESHOLD_MS = 1000;

// Maximum number of trade cleanup jobs to run at any given time
export const CLEANUP_TRADE_JOB_CONCURRENCY = 3;
