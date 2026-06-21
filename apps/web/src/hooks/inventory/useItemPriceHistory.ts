import type { ItemDetails } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { apiService } from "../../lib/api";

export const itemPriceKeys = {
  all: ["item-prices"] as const,
  detail: (itemDetailsId: ItemDetails["id"], days: number | "all") =>
    [...itemPriceKeys.all, itemDetailsId, days] as const,
};

export function useItemPriceHistory(
  itemDetailsId: ItemDetails["id"] | null,
  days: number | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: itemPriceKeys.detail(itemDetailsId ?? "", days ?? "all"),
    queryFn: () =>
      apiService.stats.getPriceHistory(itemDetailsId as string, days),
    enabled: enabled && !!itemDetailsId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}
