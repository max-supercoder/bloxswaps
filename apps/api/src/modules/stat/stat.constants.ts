import { DAY_MS } from "@bloxswaps/common";

export const TOP_ITEMS_COUNT = 30;
export const TRENDING_ITEMS_COUNT = 30;
export const VOLUME_IMBALANCE_RATIO = 1.25;
export const PRICE_CHANGE_RATIO = 1.1;
export const PRICE_HISTORY_CACHE_TTL_MS = DAY_MS / 2;
export const TRADE_VOLUME_CACHE_TTL_MS = DAY_MS;
export const TRENDING_ITEMS_CACHE_TTL_MS = DAY_MS / 2;
export const TOP_ITEM_IDS_CACHE_TTL_MS = DAY_MS;
export const HOME_PAGE_STATS_CACHE_TTL_MS = DAY_MS;
// Point budget for the admin stock history chart. The recorder writes on change every 5s, so a
// busy item's raw rows are unbounded — bucket to roughly one point per horizontal pixel instead
export const STOCK_HISTORY_MAX_POINTS = 700;
// Candidate bucket widths in minutes, smallest first. The query picks the first that keeps the
// window inside the point budget; a ladder of round numbers keeps tooltip timestamps readable
export const STOCK_HISTORY_BUCKET_MINUTES = [
  1, 5, 15, 30, 60, 120, 360, 720, 1440,
];
// Redis hash holding each item's last *recorded* stock state, so change detection never reads
// Postgres and stays correct whichever instance wins a tick
export const ITEM_STOCK_LAST_STATE_KEY = "item-stock:last";
// Single-writer guard for the stock recorder. Shorter than the 5s cron interval so the next tick
// can always acquire, and self-releasing so a crashed instance can't wedge it
export const ITEM_STOCK_RECORDER_LOCK_KEY = "item-stock:recorder-lock";
export const ITEM_STOCK_RECORDER_LOCK_TTL_MS = 4 * 1000;
