// Item details cache refresh ttl in ms. Refresh every minute
export const ITEM_DETAILS_CACHE_TTL_MS = 60 * 1000;
// Refresh quantities every 2s. Each refresh fans out over every bot's inventory, and the
// cache is per-process — so this multiplies by task count. Freshness comes from the
// item:quantity SSE push, not this poll; allocate_trade is the authority on availability.
export const QUANTITIES_CACHE_TTL_MS = 2000;
// Related items cache ttl in ms, they don't change often. Refresh every hour
export const RELATED_ITEMS_TTL_MS = 60 * 60 * 1000;
// Circulating supply aggregation cache ttl in ms. Heavy groupBy, refresh every 3 hours
export const SUPPLY_CACHE_TTL_MS = 3 * 60 * 60 * 1000;
// Previous (24h-ago) market price baseline cache ttl in ms. Slow-moving, refresh every 5 minutes
export const PREVIOUS_MARKET_PRICES_CACHE_TTL_MS = 5 * 60 * 1000;
// Per-item top holders cache ttl in ms. Refresh every 5 minutes
export const ITEM_HOLDERS_TTL_MS = 5 * 60 * 1000;
// Size of the public top-holders leaderboard returned per item
export const TOP_HOLDERS_LIMIT = 3;
