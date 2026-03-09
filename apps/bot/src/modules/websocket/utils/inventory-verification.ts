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

interface InventoryVerificationResult {
  tradeSettled: boolean;
  details: {
    hasExpectedUserItems: boolean;
    hasExpectedBotItems: boolean;
    userLostExpectedItems: boolean;
    botReceivedExpectedUserItems: boolean;
    botLostExpectedItems: boolean;
    userReceivedExpectedBotItems: boolean;
    userToBotSettled: boolean;
    botToUserSettled: boolean;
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

export function verifyTradeSettlement(params: {
  initialUserInventory: InventoryItem[];
  currentUserInventory: InventoryItem[];
  initialBotInventory: InventoryItem[];
  currentBotInventory: InventoryItem[];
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
  const currentUserMap = createInventoryMap(currentUserInventory);
  const initialBotMap = createInventoryMap(initialBotInventory);
  const currentBotMap = createInventoryMap(currentBotInventory);

  const userLossChanges = buildItemChanges(
    expectedUserItems,
    initialUserMap,
    currentUserMap,
    "decrease",
  );
  const botReceiptChanges = buildItemChanges(
    expectedUserItems,
    initialBotMap,
    currentBotMap,
    "increase",
  );
  const botLossChanges = buildItemChanges(
    expectedBotItems,
    initialBotMap,
    currentBotMap,
    "decrease",
  );
  const userReceiptChanges = buildItemChanges(
    expectedBotItems,
    initialUserMap,
    currentUserMap,
    "increase",
  );

  const hasExpectedUserItems = expectedUserItems.length > 0;
  const hasExpectedBotItems = expectedBotItems.length > 0;

  const userLostExpectedItems = hasExpectedUserItems && hasExpectedChange(userLossChanges);
  const botReceivedExpectedUserItems = hasExpectedUserItems && hasExpectedChange(botReceiptChanges);
  const botLostExpectedItems = hasExpectedBotItems && hasExpectedChange(botLossChanges);
  const userReceivedExpectedBotItems = hasExpectedBotItems && hasExpectedChange(userReceiptChanges);

  const userToBotSettled =
    !hasExpectedUserItems || (userLostExpectedItems && botReceivedExpectedUserItems);
  const botToUserSettled =
    !hasExpectedBotItems || (botLostExpectedItems && userReceivedExpectedBotItems);
  const hasExpectedMovement = hasExpectedUserItems || hasExpectedBotItems;
  const tradeSettled = hasExpectedMovement && userToBotSettled && botToUserSettled;

  return {
    tradeSettled,
    details: {
      hasExpectedUserItems,
      hasExpectedBotItems,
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
