import type { TradeItem } from "../schemas";

interface InventoryItem {
  quantity: number;
  type: string;
  inGameName: string;
}

type ItemChange = {
  name: string;
  category: string;
  expected: number;
  actual: number;
};

type VerificationSignal = boolean | null;

interface InventoryVerificationResult {
  verificationMode: "full" | "bot_only" | "user_only";
  tradeSettled: boolean;
  details: {
    hasExpectedUserItems: boolean;
    hasExpectedBotItems: boolean;
    hasCurrentUserInventory: boolean;
    hasCurrentBotInventory: boolean;
    userLostExpectedItems: VerificationSignal;
    botReceivedExpectedUserItems: VerificationSignal;
    botLostExpectedItems: VerificationSignal;
    userReceivedExpectedBotItems: VerificationSignal;
    userToBotSettled: VerificationSignal;
    botToUserSettled: VerificationSignal;
    userLossChanges: ItemChange[];
    botReceiptChanges: ItemChange[];
    botLossChanges: ItemChange[];
    userReceiptChanges: ItemChange[];
  };
}

function getInventoryKey(name: string, category: string): string {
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
  currentMap: Map<string, number>,
  direction: "increase" | "decrease",
): ItemChange[] {
  return expectedItems.map((expectedItem) => {
    const key = getInventoryKey(expectedItem.name, expectedItem.category);
    const initialQuantity = initialMap.get(key) ?? 0;
    const currentQuantity = currentMap.get(key) ?? 0;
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
  return changes.every((change) => change.actual >= change.expected);
}

function resolveLegSettlement(
  hasExpectedItems: boolean,
  leftSignal: VerificationSignal,
  rightSignal: VerificationSignal,
): VerificationSignal {
  if (!hasExpectedItems) return true;
  if (leftSignal === false || rightSignal === false) return false;
  if (leftSignal === true && rightSignal === true) return true;
  return null;
}

export function verifyTradeSettlement(params: {
  initialUserInventory: InventoryItem[];
  currentUserInventory?: InventoryItem[] | null;
  initialBotInventory: InventoryItem[];
  currentBotInventory?: InventoryItem[] | null;
  expectedUserItems: TradeItem[];
  expectedBotItems: TradeItem[];
}): InventoryVerificationResult {
  const {
    initialUserInventory,
    currentUserInventory,
    initialBotInventory,
    currentBotInventory,
    expectedUserItems,
    expectedBotItems,
  } = params;

  const initialUserMap = createInventoryMap(initialUserInventory);
  const initialBotMap = createInventoryMap(initialBotInventory);
  const hasCurrentUserInventory = !!currentUserInventory;
  const hasCurrentBotInventory = !!currentBotInventory;
  const currentUserMap = hasCurrentUserInventory
    ? createInventoryMap(currentUserInventory)
    : undefined;
  const currentBotMap = hasCurrentBotInventory
    ? createInventoryMap(currentBotInventory)
    : undefined;
  const hasExpectedUserItems = expectedUserItems.length > 0;
  const hasExpectedBotItems = expectedBotItems.length > 0;

  const userLossChanges =
    hasExpectedUserItems && currentUserMap
      ? buildItemChanges(
          expectedUserItems,
          initialUserMap,
          currentUserMap,
          "decrease",
        )
      : [];
  const botReceiptChanges =
    hasExpectedUserItems && currentBotMap
      ? buildItemChanges(
          expectedUserItems,
          initialBotMap,
          currentBotMap,
          "increase",
        )
      : [];
  const botLossChanges =
    hasExpectedBotItems && currentBotMap
      ? buildItemChanges(
          expectedBotItems,
          initialBotMap,
          currentBotMap,
          "decrease",
        )
      : [];
  const userReceiptChanges =
    hasExpectedBotItems && currentUserMap
      ? buildItemChanges(
          expectedBotItems,
          initialUserMap,
          currentUserMap,
          "increase",
        )
      : [];

  const userLostExpectedItems =
    hasExpectedUserItems && hasCurrentUserInventory
      ? hasExpectedChange(userLossChanges)
      : null;
  const botReceivedExpectedUserItems =
    hasExpectedUserItems && hasCurrentBotInventory
      ? hasExpectedChange(botReceiptChanges)
      : null;
  const botLostExpectedItems =
    hasExpectedBotItems && hasCurrentBotInventory
      ? hasExpectedChange(botLossChanges)
      : null;
  const userReceivedExpectedBotItems =
    hasExpectedBotItems && hasCurrentUserInventory
      ? hasExpectedChange(userReceiptChanges)
      : null;

  const userToBotSettled = resolveLegSettlement(
    hasExpectedUserItems,
    userLostExpectedItems,
    botReceivedExpectedUserItems,
  );
  const botToUserSettled = resolveLegSettlement(
    hasExpectedBotItems,
    botLostExpectedItems,
    userReceivedExpectedBotItems,
  );
  const hasExpectedMovement = hasExpectedUserItems || hasExpectedBotItems;
  const tradeSettled =
    hasExpectedMovement &&
    userToBotSettled === true &&
    botToUserSettled === true;

  return {
    verificationMode:
      hasCurrentUserInventory && hasCurrentBotInventory
        ? "full"
        : hasCurrentBotInventory
          ? "bot_only"
          : "user_only",
    tradeSettled,
    details: {
      hasExpectedUserItems,
      hasExpectedBotItems,
      hasCurrentUserInventory,
      hasCurrentBotInventory,
      userLostExpectedItems,
      botReceivedExpectedUserItems,
      botLostExpectedItems,
      userReceivedExpectedBotItems,
      userToBotSettled,
      botToUserSettled,
      userLossChanges,
      botReceiptChanges,
      botLossChanges,
      userReceiptChanges,
    },
  };
}
