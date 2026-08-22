import type { ItemDetails, UserInventory } from "@bloxswaps/database";
import { useMemo } from "react";
import { useOwnProfileQuery } from "./useInventoryTrackerQueries";

// Badges browse-grid tiles the player already owns; empty for signed-out visitors.
export const useOwnedQuantities = (): Map<
  ItemDetails["id"],
  UserInventory["quantity"]
> => {
  const { data: profile } = useOwnProfileQuery();

  return useMemo(
    () =>
      new Map(
        (profile?.inventory ?? []).map((item) => [item.id, item.userQuantity]),
      ),
    [profile],
  );
};
