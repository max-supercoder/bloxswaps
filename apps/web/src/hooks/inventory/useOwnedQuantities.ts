import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import { useMemo } from "react";
import { useOwnProfileQuery } from "./useInventoryTrackerQueries";

// Badges browse-grid tiles the player already owns; empty for signed-out visitors.
export const useOwnedQuantities = (): Map<
  InventoryItemDetailsResponseDto["id"],
  InventoryItemDetailsResponseDto["userQuantity"]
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
