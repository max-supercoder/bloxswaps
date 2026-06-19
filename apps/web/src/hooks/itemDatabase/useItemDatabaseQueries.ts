import type {
  ItemHoldersResponseDto,
  ItemSupplyResponseDto,
} from "@bloxswaps/dto";
import { useQuery } from "@tanstack/react-query";
import { apiService } from "@web/src/lib/api";

const itemDatabaseKeys = {
  all: ["item-database"] as const,
  holders: (itemDetailsId: ItemSupplyResponseDto["id"]) =>
    [...itemDatabaseKeys.all, "holders", itemDetailsId] as const,
};

export const useItemHolders = (
  itemDetailsId: ItemSupplyResponseDto["id"],
  initialData?: ItemHoldersResponseDto,
) =>
  useQuery({
    queryKey: itemDatabaseKeys.holders(itemDetailsId),
    queryFn: () => apiService.itemDatabase.getHolders(itemDetailsId),
    staleTime: 60 * 1000,
    initialData,
  });
