import type { ItemDetails } from "@bloxswaps/database";

// Chroma is a variant of the base item, so the name it trades under carries the prefix
export const itemDisplayName = (
  item: Pick<ItemDetails, "displayName" | "chroma">,
): string => (item.chroma ? `Chroma ${item.displayName}` : item.displayName);
