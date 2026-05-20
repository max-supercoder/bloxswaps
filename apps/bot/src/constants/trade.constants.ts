export const PROGRESS_GOALS = [
  { amount: 100, reward: 5 },
  { amount: 500, reward: 15 },
  { amount: 1000, reward: 30 },
];

export const AFFILIATE_COMMISSION_RATE = 0.1; // 10% of profit goes to affiliate

export const INVENTORY_DETAILS_BATCH_SIZE = 15;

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
