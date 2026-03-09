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
  itemsMoved: boolean;
  details: {
    userGaveItems: boolean;
    botGaveItems: boolean;
    userItemChanges: ItemChange[];
    botItemChanges: ItemChange[];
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

export function verifyItemsMovement(
  initialInventory: InventoryItem[],
  currentInventory: InventoryItem[],
  expectedUserItems: TradeItem[],
  expectedBotItems: TradeItem[],
): InventoryVerificationResult {
  const initialMap = createInventoryMap(initialInventory);
  const currentMap = createInventoryMap(currentInventory);

  const userItemChanges = buildItemChanges(
    expectedUserItems,
    initialMap,
    currentMap,
    "decrease",
  );
  const botItemChanges = buildItemChanges(
    expectedBotItems,
    initialMap,
    currentMap,
    "increase",
  );

  const userGaveItems = hasExpectedChange(userItemChanges);
  const botGaveItems = hasExpectedChange(botItemChanges);

  const hasExpectedMovement =
    userItemChanges.length > 0 || botItemChanges.length > 0;
  const itemsMoved = hasExpectedMovement && userGaveItems && botGaveItems;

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
