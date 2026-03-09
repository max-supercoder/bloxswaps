// THe number of seconds that a trade has to execute once created - set to 15 minutes
export const TRADE_VALIDITY_TIMEOUT = 15 * 60;

// Poll DB to cleanup expired trades every 10 seconds
export const CLEANUP_INTERVAL_CRON_EXPRESSION = "*/10 * * * * *";

// The receive items value threshold at which we require a user to import their inventory before trading
export const INVENTORY_VERIFY_THRESHOLD = 1000;

// The number of seconds that a user has to wait before creating a new trade
export const TRADE_CANCELLATION_COOLDOWN = 30;

// The lookback window for counting frequent user-initiated cancellations
export const TRADE_CANCELLATION_WINDOW_SECONDS = 30 * 60;

// Additional cooldown added for each extra user cancellation in the window
export const TRADE_CANCELLATION_STEP_SECONDS = 30;

// Maximum cancellation cooldown
export const TRADE_CANCELLATION_MAX_SECONDS = 10 * 60;

// Canonical reason stored when a user manually cancels a trade
export const TRADE_USER_CANCEL_REASON = "Trade cancelled by user";
