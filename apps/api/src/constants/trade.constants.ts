// THe number of seconds that a trade has to execute once created - set to 5 minutes
export const TRADE_VALIDITY_TIMEOUT = 5 * 60;

// Poll DB to cleanup expired trades every 10 seconds
export const CLEANUP_INTERVAL_CRON_EXPRESSION = '*/10 * * * * *';
