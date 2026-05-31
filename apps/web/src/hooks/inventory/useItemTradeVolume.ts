import { useQuery } from "@tanstack/react-query";
import { apiService } from "../../lib/api";
import { MAX_STAT_DAYS } from "../../lib/api/stats";

export const tradeVolumeKeys = {
  all: ["item-trade-volume"] as const,
  detail: (itemDetailsId: string) =>
    [...tradeVolumeKeys.all, itemDetailsId] as const,
};

// Fetch the item's full daily series once; consumers slice each range locally
// (mirrors how price history is sliced from the SSR prop). Keyed by item only,
// so switching ranges never refetches.
export function useItemTradeVolume(
  itemDetailsId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: tradeVolumeKeys.detail(itemDetailsId ?? ""),
    queryFn: () =>
      apiService.stats.getTradeVolume(itemDetailsId as string, MAX_STAT_DAYS),
    enabled: enabled && !!itemDetailsId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}
