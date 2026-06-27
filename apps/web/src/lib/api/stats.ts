import type { ItemDetails } from "@bloxswaps/database";
import type {
  HomepageStatsResponseDto,
  ItemDetailsResponseDto,
  PriceHistoryPointResponseDto,
  PricePredictionResponseDto,
  TradeVolumePointResponseDto,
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
  getPriceHistory: async (itemDetailsId: ItemDetails["id"], days?: number) => {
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
  getTradeVolume: async (itemDetailsId: ItemDetails["id"], days?: number) => {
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
  getPricePrediction: async (itemDetailsId: ItemDetails["id"]) => {
    try {
      const response = await api.get<{ data: PricePredictionResponseDto }>(
        `/stats/items/${itemDetailsId}/price-prediction`,
      );
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch price prediction");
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

export async function getTrendingItemsCached(): Promise<
  ItemDetailsResponseDto[]
> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/stats/trending-items`,
      { next: { revalidate: ONE_HOUR_SECONDS } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data: ItemDetailsResponseDto[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}

export async function getPriceHistoryCached(
  itemDetailsId: ItemDetails["id"],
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

export async function getPricePredictionCached(
  itemDetailsId: ItemDetails["id"],
): Promise<PricePredictionResponseDto | null> {
  try {
    const res = await fetch(
      `${env.NEXT_PUBLIC_API_BASE_URI}/stats/items/${itemDetailsId}/price-prediction`,
      { next: { revalidate: ONE_HOUR_SECONDS } },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data: PricePredictionResponseDto };
    return json.data ?? null;
  } catch {
    return null;
  }
}

// Fetch the full daily series (the endpoint defaults to 30 days, so request the
// max explicitly); the chart slices each range from it locally.
export async function getTradeVolumeCached(
  itemDetailsId: ItemDetails["id"],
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
