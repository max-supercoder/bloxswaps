import type { Bot, ItemDetails } from "@bloxswaps/database";

/**
 * One line of a bot's held stock. Quantities come from the `bot:<id>:inventory` redis hash the bot
 * service writes; everything describing the item comes from Postgres, so reading this never touches
 * the bot itself.
 */
export interface BotInventoryItem {
  itemDetailsId: ItemDetails["id"];
  displayName: ItemDetails["displayName"];
  type: ItemDetails["type"];
  rarity: ItemDetails["rarity"];
  chroma: ItemDetails["chroma"];
  image: ItemDetails["image"];
  quantity: number;
  // Decimal on the Price row, sent as a plain number — null when the item has no price on file
  marketPrice: number | null;
}

export interface BotInventory {
  botId: Bot["id"];
  items: BotInventoryItem[];
  // Held across every line, so the panel does not re-add what the server already summed
  totalQuantity: number;
  totalValue: number;
  // Ids in redis with no item_details row — a real reading, not an error, and worth seeing
  unknownItemIds: ItemDetails["id"][];
}
