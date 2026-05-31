import { useQuery } from "@tanstack/react-query";
import { apiService } from "../../lib/api";

export const tradeVolumeKeys = {
  all: ["item-trade-volume"] as const,
  detail: (itemDetailsId: string, days: number) =>
    [...tradeVolumeKeys.all, itemDetailsId, days] as const,
};

export function useItemTradeVolume(
  itemDetailsId: string | null,
  days: number,
  enabled = true,
) {
  return useQuery({
    queryKey: tradeVolumeKeys.detail(itemDetailsId ?? "", days),
    queryFn: () =>
      apiService.stats.getTradeVolume(itemDetailsId as string, days),
    enabled: enabled && !!itemDetailsId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}
