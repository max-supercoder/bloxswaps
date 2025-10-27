// THe number of seconds that a trade has to execute once created - set to 15 minutes
export const TRADE_VALIDITY_TIMEOUT = 15 * 60;

// Poll DB to cleanup expired trades every 10 seconds
export const CLEANUP_INTERVAL_CRON_EXPRESSION = '*/10 * * * * *';

// The receive items value threshold at which we require a user to import their inventory before trading
export const INVENTORY_VERIFY_THRESHOLD = 1000;

// The number of seconds that a user has to wait before creating a new trade
export const TRADE_CANCELLATION_COOLDOWN = 30;
