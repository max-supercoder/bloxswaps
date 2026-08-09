import type { ItemDetails } from "@bloxswaps/database";
import type { DaysRangeQueryDto } from "@bloxswaps/dto";
import { useQuery } from "@tanstack/react-query";
import { admin } from "@web/src/lib/api/admin";

export const itemStockKeys = {
  all: ["adminItemStock"] as const,
  history: (
    itemDetailsId: ItemDetails["id"],
    days: DaysRangeQueryDto["days"],
  ) => [...itemStockKeys.all, itemDetailsId, days] as const,
};

export function useItemStockHistory(
  itemDetailsId: ItemDetails["id"] | null,
  days: DaysRangeQueryDto["days"],
) {
  return useQuery({
    queryKey: itemStockKeys.history(itemDetailsId ?? "", days),
    queryFn: () => admin.getItemStockHistory(itemDetailsId as string, days),
    enabled: !!itemDetailsId,
    // Short: this view exists to watch live inventory, so stale data defeats the point
    staleTime: 30 * 1000,
  });
}
