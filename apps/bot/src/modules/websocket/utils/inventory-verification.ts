import type { TradeItem } from "../schemas";

interface InventoryItem {
  quantity: number;
  type: string;
  inGameName: string;
}

export type ItemChange = Pick<TradeItem, "name" | "category"> & {
  expected: TradeItem["quantity"];
  actual: number; // signed delta between snapshots, not a quantity field
};

type VerificationSignal = boolean | null;

export interface InventoryVerificationResult {
  verificationMode: "bot_only";
  tradeSettled: boolean;
  details: {
    hasExpectedUserItems: boolean;
    hasExpectedBotItems: boolean;
    hasCurrentUserInventory: false;
    hasCurrentBotInventory: true;
    userLostExpectedItems: null;
    botReceivedExpectedUserItems: VerificationSignal;
    botLostExpectedItems: VerificationSignal;
    userReceivedExpectedBotItems: null;
    userToBotSettled: VerificationSignal;
    botToUserSettled: VerificationSignal;
    userLossChanges: ItemChange[];
    botReceiptChanges: ItemChange[];
    botLossChanges: ItemChange[];
    userReceiptChanges: ItemChange[];
  };
}

export function getInventoryKey(name: string, category: string): string {
  return `${name}:${category}`;
}

function createInventoryMap(inventory: InventoryItem[]): Map<string, number> {
  const inventoryMap = new Map<string, number>();

  for (const item of inventory) {
    const key = getInventoryKey(item.inGameName, item.type);
    inventoryMap.set(key, (inventoryMap.get(key) ?? 0) + item.quantity);
  }

  return inventoryMap;
}

function buildItemChanges(
  expectedItems: TradeItem[],
  initialMap: Map<string, number>,
  currentQuantities: Record<string, number>,
  direction: "increase" | "decrease",
): ItemChange[] {
  return expectedItems.map((expectedItem) => {
    const key = getInventoryKey(expectedItem.name, expectedItem.category);
    const initialQuantity = initialMap.get(key) ?? 0;
    const currentQuantity = currentQuantities[key] ?? 0;
    const actualChange =
      direction === "decrease"
        ? initialQuantity - currentQuantity
        : currentQuantity - initialQuantity;

    return {
      name: expectedItem.name,
      category: expectedItem.category,
      expected: expectedItem.quantity,
      actual: actualChange,
    };
  });
}

function hasExpectedChange(changes: ItemChange[]): boolean {
  return changes.every((change) => change.actual === change.expected);
}

export function hasAnyMovement(changes: ItemChange[]): boolean {
  return changes.some((change) => change.actual > 0);
}

/**
 * Collects the unique items to look up, from both sides of the trade.
 */
export function collectItemsToCheck(
  expectedUserItems: TradeItem[],
  expectedBotItems: TradeItem[],
): Array<Pick<TradeItem, "name" | "category">> {
  const seen = new Set<string>();
  const items: Array<Pick<TradeItem, "name" | "category">> = [];

  for (const item of [...expectedUserItems, ...expectedBotItems]) {
    const key = getInventoryKey(item.name, item.category);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ name: item.name, category: item.category });
  }

  return items;
}

/**
 * Bot-only settlement verification using targeted quantity deltas.
 *
 * Compares the bot's initial inventory snapshot against current quantities
 * (fetched via targeted lookup) to determine if trade items moved.
 *
 * - Bot gains (expectedUserItems): bot's quantity should INCREASE
 * - Bot losses (expectedBotItems): bot's quantity should DECREASE
 *
 * User-side signals are always null since we no longer fetch user inventory.
 */
export function verifyTradeSettlement(params: {
  initialBotInventory: InventoryItem[];
  currentBotQuantities: Record<string, number>;
  expectedUserItems: TradeItem[];
  expectedBotItems: TradeItem[];
}): InventoryVerificationResult {
  const {
    initialBotInventory,
    currentBotQuantities,
    expectedUserItems,
    expectedBotItems,
  } = params;

  const initialBotMap = createInventoryMap(initialBotInventory);
  const hasExpectedUserItems = expectedUserItems.length > 0;
  const hasExpectedBotItems = expectedBotItems.length > 0;

  // Bot receipt changes: bot should have gained the user's items (increase)
  const botReceiptChanges = hasExpectedUserItems
    ? buildItemChanges(
        expectedUserItems,
        initialBotMap,
        currentBotQuantities,
        "increase",
      )
    : [];

  // Bot loss changes: bot should have lost its own items (decrease)
  const botLossChanges = hasExpectedBotItems
    ? buildItemChanges(
        expectedBotItems,
        initialBotMap,
        currentBotQuantities,
        "decrease",
      )
    : [];

  const botReceivedExpectedUserItems = hasExpectedUserItems
    ? hasExpectedChange(botReceiptChanges)
    : null;

  const botLostExpectedItems = hasExpectedBotItems
    ? hasExpectedChange(botLossChanges)
    : null;

  // User-to-bot: settled if bot received the user's items (user-side unknown)
  const userToBotSettled = hasExpectedUserItems
    ? botReceivedExpectedUserItems
    : true;

  // Bot-to-user: settled if bot lost its items (user-side unknown)
  const botToUserSettled = hasExpectedBotItems ? botLostExpectedItems : true;

  const hasExpectedMovement = hasExpectedUserItems || hasExpectedBotItems;
  const tradeSettled =
    hasExpectedMovement &&
    userToBotSettled === true &&
    botToUserSettled === true;

  return {
    verificationMode: "bot_only",
    tradeSettled,
    details: {
      hasExpectedUserItems,
      hasExpectedBotItems,
      hasCurrentUserInventory: false,
      hasCurrentBotInventory: true,
      userLostExpectedItems: null,
      botReceivedExpectedUserItems,
      botLostExpectedItems,
      userReceivedExpectedBotItems: null,
      userToBotSettled,
      botToUserSettled,
      userLossChanges: [],
      botReceiptChanges,
      botLossChanges,
      userReceiptChanges: [],
    },
  };
}
