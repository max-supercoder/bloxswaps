// The number of milliseconds that a trade has to execute once created - set to 15 minutes
export const TRADE_VALIDITY_TIMEOUT_MS = 15 * 60 * 1000;

// If a cleanup attempt fails, try to clean up again 10 seconds later
export const TRADE_CLEANUP_JOB_BACKOFF_MS = 10 * 1000;

// The receive items value threshold at which we require a user to import their inventory before trading
export const INVENTORY_VERIFY_THRESHOLD = 1000;

// The number of seconds that a user has to wait before creating a new trade
export const TRADE_CANCELLATION_COOLDOWN = 60;

// The lookback window for counting frequent user-initiated cancellations
export const TRADE_CANCELLATION_WINDOW_SECONDS = 30 * 60;

// Additional cooldown added for each extra user cancellation in the window
export const TRADE_CANCELLATION_STEP_SECONDS = 30;

// Maximum cancellation cooldown
export const TRADE_CANCELLATION_MAX_SECONDS = 10 * 60;

// The number of MS before the DB transaction to create a trade times out
export const TRADE_TRANSACTION_TIMEOUT_MS = 10000;

// Trades whose create transaction exceeds this duration are logged for diagnostics
export const SLOW_TRADE_TX_LOG_THRESHOLD_MS = 1000;

// Maximum number of trade cleanup jobs to run at any given time
export const CLEANUP_TRADE_JOB_CONCURRENCY = 3;
