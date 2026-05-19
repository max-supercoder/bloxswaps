import type { ItemDetails } from "@bloxswaps/database";

export type ItemQuantitySource = Pick<ItemDetails, "id" | "stockLimit">;

export interface ItemQuantity {
  appAvailableQuantity: number;
  userAvailableQuantity: number;
}

export type ItemQuantities = Record<string, ItemQuantity>;
