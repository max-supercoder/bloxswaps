import { MIN_MS } from "@bloxswaps/common";
import type { ItemDetails } from "@bloxswaps/database";
import { useQuery } from "@tanstack/react-query";
import { items } from "@web/src/lib/api/items";

const itemKeys = {
  all: ["items"] as const,
  holders: (itemDetailsId: ItemDetails["id"]) =>
    [...itemKeys.all, "holders", itemDetailsId] as const,
};

// Pass an empty id to hold the query idle until an item has been picked.
export const useItemHoldersQuery = (itemDetailsId: ItemDetails["id"]) =>
  useQuery({
    queryKey: itemKeys.holders(itemDetailsId),
    queryFn: () => items.getHolders(itemDetailsId),
    enabled: Boolean(itemDetailsId),
    staleTime: 5 * MIN_MS,
  });
