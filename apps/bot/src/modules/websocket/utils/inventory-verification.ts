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
    /** Expected vs actual NET stock change per item. This is the verdict. */
    netChanges: ItemChange[];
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

/**
 * What the leg says the bot's stock should end up doing, per item.
 *
 * Items the bot receives count up, items it gives count down, and an item on
 * both sides collapses to the difference.
 */
function buildNetChanges(
  expectedUserItems: TradeItem[],
  expectedBotItems: TradeItem[],
  initialMap: Map<string, number>,
  currentQuantities: Record<string, number>,
): ItemChange[] {
  const expected = new Map<string, ItemChange>();

  const fold = (items: TradeItem[], sign: 1 | -1) => {
    for (const item of items) {
      const key = getInventoryKey(item.name, item.category);
      const existing = expected.get(key);
      if (existing) {
        existing.expected += sign * item.quantity;
        continue;
      }
      expected.set(key, {
        name: item.name,
        category: item.category,
        expected: sign * item.quantity,
        actual: (currentQuantities[key] ?? 0) - (initialMap.get(key) ?? 0),
      });
    }
  };

  fold(expectedUserItems, 1);
  fold(expectedBotItems, -1);

  return [...expected.values()];
}

function hasExpectedChange(changes: ItemChange[]): boolean {
  return changes.every((change) => change.actual === change.expected);
}

/**
 * Whether ANY of these items moved at all, in either direction.
 *
 * Signed, because a net change is negative for an item the bot gave away and a
 * `> 0` test read that as stillness - which then deleted the settlement journal
 * on exactly the half-settled trade whose witness a human would need.
 */
export function hasAnyMovement(changes: ItemChange[]): boolean {
  return changes.some((change) => change.actual !== 0);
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
 * Baseline items this leg never touched that the current read no longer shows.
 *
 * A settlement check reads an ABSENT item as a quantity of zero, so a read that
 * silently dropped items is indistinguishable from the bot having given them
 * away — for a give-only leg that is a completed trade that never happened, the
 * exact bug this verification exists to catch. The game's inventory snapshot
 * really does drop items: getUserInventorySnapshot in tradeHandler.luau skips
 * anything findItemType cannot resolve, and getUserInventoryFromGame discards
 * the droppedUnknownType diagnostic before it ever reaches this service, so
 * absence arrives here unexplained and unmarked.
 *
 * Nothing else about the bot's stock may move while one of its trades is open,
 * so any OTHER item shrinking means the read is untrustworthy rather than that
 * the trade settled. Growth is ignored: claim modals left over from earlier
 * trades legitimately land between the two reads.
 */
export function unexplainedLosses(
  initialBotInventory: InventoryItem[],
  currentInventory: InventoryItem[],
  tradedItems: Array<Pick<TradeItem, "name" | "category">>,
): string[] {
  const traded = new Set(
    tradedItems.map((item) => getInventoryKey(item.name, item.category)),
  );
  const before = createInventoryMap(initialBotInventory);
  const after = createInventoryMap(currentInventory);

  const lost: string[] = [];
  for (const [key, quantity] of before) {
    if (traded.has(key)) continue;
    if ((after.get(key) ?? 0) < quantity) lost.push(key);
  }

  return lost;
}

/**
 * Projects a full inventory onto just the items a settlement check asks about.
 *
 * A bot with an executor answers get_inventory_quantities directly. A
 * screen-reading one has no executor, so its stock is read whole by its lobby
 * owner and narrowed here — keyed by the same function as the baseline, so the
 * two sides of the diff cannot drift apart.
 */
export function quantitiesFor(
  inventory: InventoryItem[],
  items: Array<Pick<TradeItem, "name" | "category">>,
): Record<string, number> {
  const inventoryMap = createInventoryMap(inventory);
  const quantities: Record<string, number> = {};

  for (const item of items) {
    const key = getInventoryKey(item.name, item.category);
    quantities[key] = inventoryMap.get(key) ?? 0;
  }

  return quantities;
}

/**
 * Settlement verification against the bot's OWN stock.
 *
 * The bot is the only party we can measure honestly: it is always in the
 * server, it runs one trade at a time, and nothing but the trade may move its
 * stock while a leg is open. The partner is neither - they can leave the moment
 * their half is done, and they can move their own items around between the two
 * reads - so their inventory is never the witness.
 *
 * Compared as a NET change per item, not as a gain check plus a loss check. A
 * leg can name the same item on BOTH sides (a swap allocates the user's items
 * to whichever bot already owed one, so two-sided legs are the normal shape,
 * not a corner). Checked as two opposing expectations, such a leg is
 * arithmetically impossible to satisfy - +1 and -2 cannot both hold on one
 * scalar - so a perfectly settled swap was refused. Netted, it just works:
 * expected is what the leg says the bot ends up with, and actual is what it
 * ended up with.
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

  const netChanges = buildNetChanges(
    expectedUserItems,
    expectedBotItems,
    initialBotMap,
    currentBotQuantities,
  );

  // Kept whole for the log and the integrity alert: when a leg does NOT name
  // the same item twice these are the two halves of the net, and naming which
  // direction failed is what makes an alert actionable.
  const botReceiptChanges = hasExpectedUserItems
    ? buildItemChanges(
        expectedUserItems,
        initialBotMap,
        currentBotQuantities,
        "increase",
      )
    : [];
  const botLossChanges = hasExpectedBotItems
    ? buildItemChanges(
        expectedBotItems,
        initialBotMap,
        currentBotQuantities,
        "decrease",
      )
    : [];

  const settled = netChanges.length > 0 && hasExpectedChange(netChanges);
  const botReceivedExpectedUserItems = hasExpectedUserItems ? settled : null;
  const botLostExpectedItems = hasExpectedBotItems ? settled : null;

  return {
    verificationMode: "bot_only",
    tradeSettled: settled,
    details: {
      hasExpectedUserItems,
      hasExpectedBotItems,
      hasCurrentUserInventory: false,
      hasCurrentBotInventory: true,
      userLostExpectedItems: null,
      botReceivedExpectedUserItems,
      botLostExpectedItems,
      userReceivedExpectedBotItems: null,
      userToBotSettled: hasExpectedUserItems ? settled : true,
      botToUserSettled: hasExpectedBotItems ? settled : true,
      userLossChanges: [],
      botReceiptChanges,
      botLossChanges,
      userReceiptChanges: [],
      netChanges,
    },
  };
}
