// The BullMQ queue holding trade-cleanup jobs. The API schedules and reaps them; the bot bumps them out as legs complete.
export const TRADE_CLEANUP_QUEUE_NAME = "trade";

// The number of milliseconds that a trade has to execute once created - set to 15 minutes
export const TRADE_VALIDITY_TIMEOUT_MS = 15 * 60 * 1000;
