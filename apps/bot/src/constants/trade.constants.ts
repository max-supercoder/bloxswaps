export const PROGRESS_GOALS = [
  { amount: 100, reward: 5 },
  { amount: 500, reward: 25 },
  { amount: 1000, reward: 50 },
];

export const AFFILIATE_COMMISSION_RATE = 0.1; // 10% of profit goes to affiliate

export const INVENTORY_BATCH_SIZE = 20;
export const INVENTORY_DETAILS_BATCH_SIZE = 15;

// Used only when an in-game decline reaches the backend without a more specific server-side reason.
export const TRADE_CANCELLED_FALLBACK_REASON = "Trade declined in-game";
export const TRADE_CANCELLED_REASON_PLAYER_LEFT = "Player left the game during trade";
