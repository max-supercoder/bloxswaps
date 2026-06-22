import type { ItemDetails } from "@bloxswaps/database";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { apiService } from "../../lib/api";
import { MAX_STAT_DAYS } from "../../lib/api/stats";

export const tradeVolumeKeys = {
  all: ["item-trade-volume"] as const,
  detail: (itemDetailsId: ItemDetails["id"]) =>
    [...tradeVolumeKeys.all, itemDetailsId] as const,
};

// Fetch the item's full daily series once; consumers slice each range locally
// (mirrors how price history is sliced from the SSR prop). Keyed by item only,
// so switching ranges never refetches.
function itemTradeVolumeOptions(itemDetailsId: ItemDetails["id"]) {
  return {
    queryKey: tradeVolumeKeys.detail(itemDetailsId),
    queryFn: () =>
      apiService.stats.getTradeVolume(itemDetailsId, MAX_STAT_DAYS),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  };
}

export function useItemTradeVolume(
  itemDetailsId: ItemDetails["id"] | null,
  enabled = true,
) {
  return useQuery({
    ...itemTradeVolumeOptions(itemDetailsId ?? ""),
    enabled: enabled && !!itemDetailsId,
  });
}

// Warm the cache on chart mount so the first VOLUME open usually hits cache
// instead of waiting on the request.
export function usePrefetchItemTradeVolume() {
  const queryClient = useQueryClient();
  return useCallback(
    (itemDetailsId: ItemDetails["id"]) =>
      queryClient.prefetchQuery(itemTradeVolumeOptions(itemDetailsId)),
    [queryClient],
  );
}
