import type { ItemDetails } from "@bloxswaps/database";

export type ItemQuantitySource = Pick<ItemDetails, "id" | "stockLimit">;

export interface ItemQuantity {
  appAvailableQuantity: number;
  userAvailableQuantity: number;
}

export type ItemQuantities = Record<ItemDetails["id"], ItemQuantity>;

/**
 * The two published availabilities plus the raw components they're derived from. Availability
 * alone can't be inverted back to these — userAvailableQuantity clamps at 0 and
 * appAvailableQuantity both filters to live bots and clamps per bot — so anything recording
 * stock state needs all six.
 */
export interface ItemFullQuantity extends ItemQuantity {
  inventoryQuantity: number;
  inventoryQuantityOnline: number;
  inProgressAppQuantity: number;
  inProgressUserQuantity: number;
}

export type ItemFullQuantities = Record<ItemDetails["id"], ItemFullQuantity>;
