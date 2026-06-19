import { MIN_MS } from "@api/src/constants/time.constants";
import { DAY_MS } from "@bloxswaps/common";

export const TOP_ITEMS_COUNT = 30;
export const TRENDING_ITEMS_COUNT = 30;
export const VOLUME_IMBALANCE_RATIO = 1.25;
export const PRICE_CHANGE_RATIO = 1.1;
export const PRICE_HISTORY_CACHE_TTL_MS = 15 * MIN_MS;
export const TRADE_VOLUME_CACHE_TTL_MS = 15 * MIN_MS;
export const TRENDING_ITEMS_CACHE_TTL_MS = 5 * MIN_MS;
export const TOP_ITEM_IDS_CACHE_TTL_MS = DAY_MS;
export const HOME_PAGE_STATS_CACHE_TTL_MS = DAY_MS;
