import type { LeaderboardEntryResponseDto } from "@bloxswaps/dto";
import { useQuery } from "@tanstack/react-query";
import { leaderboard } from "@web/src/lib/api/leaderboard";

const leaderboardKeys = {
  all: ["leaderboard"] as const,
  inventory: () => [...leaderboardKeys.all, "inventory"] as const,
};

export const useInventoryLeaderboard = (
  initialData?: LeaderboardEntryResponseDto[],
) =>
  useQuery({
    queryKey: leaderboardKeys.inventory(),
    queryFn: leaderboard.getInventory,
    staleTime: 60 * 1000,
    // Only seed when SSR produced rows — an empty/failed fetch should still
    // let the client fetch instead of locking in a stale-empty result.
    initialData: initialData?.length ? initialData : undefined,
  });
