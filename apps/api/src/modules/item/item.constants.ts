// Item details cache refresh ttl in ms. Refresh every minute
export const ITEM_DETAILS_CACHE_TTL = 60 * 1000;
// Refresh quantities every 250 ms. Don't want to be blocking redis with spam queries but don't want to get out of date either
export const QUANTITIES_CACHE_TTL = 250;
// Related items cache ttl in ms, they don't change often. Refresh every hour
export const RELATED_ITEMS_TTL_MS = 60 * 60 * 1000;
