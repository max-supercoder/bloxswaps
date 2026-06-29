import type { ItemDetails } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { apiService } from "../../lib/api";

export const pricePredictionKeys = {
  all: ["item-price-prediction"] as const,
  detail: (itemDetailsId: ItemDetails["id"]) =>
    [...pricePredictionKeys.all, itemDetailsId] as const,
};

export function useItemPricePrediction(
  itemDetailsId: ItemDetails["id"] | null,
  enabled = true,
) {
  return useQuery({
    queryKey: pricePredictionKeys.detail(itemDetailsId ?? ""),
    queryFn: () => apiService.stats.getPricePrediction(itemDetailsId as string),
    enabled: enabled && !!itemDetailsId,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}
