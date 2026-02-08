import type { GameTradeItem } from "../types.js";

interface InventoryItem {
  quantity: number;
  type: string;
  inGameName: string;
}

export interface InventoryVerificationResult {
  itemsMoved: boolean;
  details: {
    userGaveItems: boolean;
    botGaveItems: boolean;
    userItemChanges: Array<{ name: string; category: string; expected: number; actual: number }>;
    botItemChanges: Array<{ name: string; category: string; expected: number; actual: number }>;
  };
}

/**
 * Compare user inventory snapshots to determine if trade items actually moved.
 *
 * For items the user was supposed to give (expectedUserItems):
 *   Check if user quantity DECREASED by at least the expected amount.
 *
 * For items the bot was supposed to give (expectedBotItems):
 *   Check if user quantity INCREASED by at least the expected amount.
 *
 * Returns itemsMoved=true if either direction shows full movement
 * (conservative — protects against item loss).
 */
export function verifyItemsMovement(
  initialInventory: InventoryItem[],
  currentInventory: InventoryItem[],
  expectedUserItems: GameTradeItem[],
  expectedBotItems: GameTradeItem[],
): InventoryVerificationResult {
  const initialMap = new Map<string, number>();
  for (const item of initialInventory) {
    const key = `${item.inGameName}:${item.type}`;
    initialMap.set(key, (initialMap.get(key) ?? 0) + item.quantity);
  }

  const currentMap = new Map<string, number>();
  for (const item of currentInventory) {
    const key = `${item.inGameName}:${item.type}`;
    currentMap.set(key, (currentMap.get(key) ?? 0) + item.quantity);
  }

  // Check items user was supposed to give: quantity should have DECREASED
  const userItemChanges: InventoryVerificationResult["details"]["userItemChanges"] = [];
  let userGaveItems = expectedUserItems.length > 0;

  for (const expected of expectedUserItems) {
    const key = `${expected.name}:${expected.category}`;
    const initialQty = initialMap.get(key) ?? 0;
    const currentQty = currentMap.get(key) ?? 0;
    const actualDecrease = initialQty - currentQty;

    userItemChanges.push({
      name: expected.name,
      category: expected.category,
      expected: expected.quantity,
      actual: actualDecrease,
    });

    if (actualDecrease < expected.quantity) {
      userGaveItems = false;
    }
  }

  if (expectedUserItems.length === 0) {
    userGaveItems = true;
  }

  // Check items bot was supposed to give: user quantity should have INCREASED
  const botItemChanges: InventoryVerificationResult["details"]["botItemChanges"] = [];
  let botGaveItems = expectedBotItems.length > 0;

  for (const expected of expectedBotItems) {
    const key = `${expected.name}:${expected.category}`;
    const initialQty = initialMap.get(key) ?? 0;
    const currentQty = currentMap.get(key) ?? 0;
    const actualIncrease = currentQty - initialQty;

    botItemChanges.push({
      name: expected.name,
      category: expected.category,
      expected: expected.quantity,
      actual: actualIncrease,
    });

    if (actualIncrease < expected.quantity) {
      botGaveItems = false;
    }
  }

  if (expectedBotItems.length === 0) {
    botGaveItems = true;
  }

  const itemsMoved = userGaveItems || botGaveItems;

  return {
    itemsMoved,
    details: {
      userGaveItems,
      botGaveItems,
      userItemChanges,
      botItemChanges,
    },
  };
}
