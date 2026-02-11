import type { HomepageStatsResponseDto, ItemDetailsResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mjs";
import { api, handleError } from "./instance";

export const stats = {
  getHomepageStats: async () => {
    try {
      const response = await api.get<{ data: HomepageStatsResponseDto }>("/stats/homepage");
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch homepage stats");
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

export async function getHomepageStatsCached(revalidateSeconds = 604800): Promise<HomepageStats> {
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/stats/homepage`, {
      next: { revalidate: revalidateSeconds },
      // cache: "force-cache",
    });
    console.log("Fetching homepage stats, response status:", res.status);
    if (!res.ok) return FALLBACK_STATS;
    const json = (await res.json()) as { data: HomepageStatsResponseDto };

    console.log("Fetched homepage stats:", json.data);
    return {
      totalCompletedTrades: json.data?.totalCompletedTrades ?? FALLBACK_STATS.totalCompletedTrades,
      totalUsers: json.data?.totalUsers ?? FALLBACK_STATS.totalUsers,
    };
  } catch {
    console.error("Error fetching homepage stats, using fallback values.");
    return FALLBACK_STATS;
  }
}

export async function getTopItemsCached(
  revalidateSeconds = 604800,
): Promise<ItemDetailsResponseDto[]> {
  try {
    const res = await fetch(`${env.NEXT_PUBLIC_API_BASE_URI}/stats/top-items`, {
      next: { revalidate: revalidateSeconds },
      cache: "force-cache",
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data: ItemDetailsResponseDto[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}
