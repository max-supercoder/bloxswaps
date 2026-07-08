// The number of milliseconds that a trade has to execute once created - set to 15 minutes
export const TRADE_VALIDITY_TIMEOUT_MS = 15 * 60 * 1000;

// If a cleanup attempt fails, try to clean up again 10 seconds later
export const TRADE_CLEANUP_JOB_BACKOFF_MS = 10 * 1000;

// Base lifetime every trade gets before the cleanup job forcibly expires it
export const TRADE_CLEANUP_BASE_DELAY_MS = 10 * 60 * 1000;

// Extra lifetime granted per bot join beyond the base threshold (more bots take longer to execute)
export const TRADE_CLEANUP_DELAY_PER_BOT_MS = 3 * 60 * 1000;

// Number of bot joins already covered by the base delay before extra time is added
export const TRADE_CLEANUP_BOT_THRESHOLD = 3;

// Each completed bot trade pushes the cleanup expiry out to 5 minutes from now, so an actively-progressing multi-bot trade isn't force-expired mid-trade
export const TRADE_CLEANUP_STEP_EXTENSION_MS = 5 * 60 * 1000;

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
