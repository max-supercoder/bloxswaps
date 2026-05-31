import type {
  HomepageStatsResponseDto,
  ItemDetailsResponseDto,
  PriceHistoryPointResponseDto,
  TradeVolumePointResponseDto,
  TrendingItemResponseDto,
} from "@bloxswaps/dto";
import env from "@web/env.mts";
import { api, handleError } from "./instance";

// Mirrors MAX_STAT_DAYS in @bloxswaps/dto. Defined locally because the web app
// only imports the dto package as types — importing a runtime value pulls the
// decorated (class-transformer) barrel into the bundle and breaks at runtime.
export const MAX_STAT_DAYS = 365;

export const stats = {
  getHomepageStats: async () => {
    try {
      const response = await api.get<{ data: HomepageStatsResponseDto }>(
        "/stats/homepage",
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch homepage stats");
    }
  },
  getPriceHistory: async (itemDetailsId: string, days?: number) => {
    try {
      const response = await api.get<{ data: PriceHistoryPointResponseDto[] }>(
        `/stats/items/${itemDetailsId}/price-history`,
        { params: days !== undefined ? { days } : undefined },
      );
      return response.data.data ?? [];
    } catch (error) {
      throw handleError(error, "Failed to fetch price history");
    }
  },
  getTradeVolume: async (itemDetailsId: string, days?: number) => {
    try {
      const response = await api.get<{ data: TradeVolumePointResponseDto[] }>(
        `/stats/items/${itemDetailsId}/trade-volume`,
        { params: days !== undefined ? { days } : undefined },
      );
      return response.data.data ?? [];
    } catch (error) {
      throw handleError(error, "Failed to fetch trade volume");
    }
  },
  getTrendingItems: async () => {
    try {
      const response = await api.get<{ data: TrendingItemResponseDto[] }>(
        "/stats/trending-items",
      );
      return response.data.data ?? [];
    } catch (error) {
      throw handleError(error, "Failed to fetch trending items");
    }
  },
};

export type HomepageStats = {
  totalCompletedTrades: number;
  totalUsers: number;
};

const FALLBACK_STATS: HomepageStats = {
  totalCompletedTrades: 400000,
  totalUsers: 95000,
};

const ONE_HOUR_SECONDS = 3600;

export async function getHomepageStatsCached(): Promise<HomepageStats> {
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/stats/homepage`, {
      next: { revalidate: ONE_HOUR_SECONDS },
    });
    if (!res.ok) return FALLBACK_STATS;
    const json = (await res.json()) as { data: HomepageStatsResponseDto };

    return {
      totalCompletedTrades:
        json.data?.totalCompletedTrades ?? FALLBACK_STATS.totalCompletedTrades,
      totalUsers: json.data?.totalUsers ?? FALLBACK_STATS.totalUsers,
    };
  } catch {
    return FALLBACK_STATS;
  }
}

export async function getTopItemsCached(): Promise<ItemDetailsResponseDto[]> {
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/stats/top-items`, {
      next: { revalidate: ONE_HOUR_SECONDS },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data: ItemDetailsResponseDto[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}

export async function getPriceHistoryCached(
  itemDetailsId: string,
): Promise<PriceHistoryPointResponseDto[]> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/stats/items/${itemDetailsId}/price-history`,
      { next: { revalidate: ONE_HOUR_SECONDS } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data: PriceHistoryPointResponseDto[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}

// Fetch the full range so the client can slice each chart range locally.
export async function getTradeVolumeCached(
  itemDetailsId: string,
): Promise<TradeVolumePointResponseDto[]> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/stats/items/${itemDetailsId}/trade-volume?days=${MAX_STAT_DAYS}`,
      { next: { revalidate: ONE_HOUR_SECONDS } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data: TradeVolumePointResponseDto[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}

const FIVE_MINUTES_SECONDS = 300;

export async function getTrendingItemsCached(): Promise<
  TrendingItemResponseDto[]
> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/stats/trending-items`,
      { next: { revalidate: FIVE_MINUTES_SECONDS } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data: TrendingItemResponseDto[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}
