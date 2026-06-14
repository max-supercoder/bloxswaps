import type { LeaderboardEntryResponseDto } from "@bloxswaps/dto";
import env from "@web/env.mts";
import { api, handleError } from "./instance";

export const leaderboard = {
  getInventory: async () => {
    try {
      const response = await api.get<
        ApiResponse<LeaderboardEntryResponseDto[]>
      >("/leaderboard/inventory");
      return response.data.data;
    } catch (error) {
      throw handleError(error, "Failed to fetch the inventory leaderboard");
    }
  },
};

// Server-side, ISR-cached fetch for SSR. Public endpoint — no session needed.
export async function getInventoryLeaderboardCached(
  revalidateSeconds = 3600,
): Promise<LeaderboardEntryResponseDto[]> {
  const res = await fetch(
    `${env.NEXT_PUBLIC_API_BASE_URI}/leaderboard/inventory`,
    {
      next: { revalidate: revalidateSeconds },
      cache: "force-cache",
    },
  );

  if (!res.ok) {
    throw new Error(
      `Failed to fetch leaderboard: ${res.status} ${res.statusText}`,
    );
  }

  const json = (await res.json()) as ApiResponse<LeaderboardEntryResponseDto[]>;
  return json.data ?? [];
}
