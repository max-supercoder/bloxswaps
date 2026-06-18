import type {
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
  ItemQuantityMessageDto,
} from "@bloxswaps/dto";
import Decimal from "decimal.js";
import { create } from "zustand";
import { useProductFiltersStore } from "./productFilters";

// Dispatched after a batch of SSE item-quantity updates is applied so the cart
// store can clamp receive-item quantities — kept as a window event to keep the
// products store decoupled from cart internals.
export const ITEM_QUANTITY_UPDATE = "item:quantity-update";

export type ItemQuantityUpdate = Pick<
  ItemQuantityMessageDto,
  "appAvailableQuantity" | "userAvailableQuantity"
>;

/** Batch SSE updates over this window to avoid per-message re-renders */
const BATCH_FLUSH_MS = 100;

// SSE item-quantity updates are buffered here (outside reactive state) and
// flushed in one pass — much cheaper than applying each message individually.
const pendingUpdates = new Map<string, ItemQuantityUpdate>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

// allSendItems can hold either site stock (`/items`) or the user's own
// inventory (`/inventory`) depending on the active sendTradeActiveTab.
export type DisplaySendItem =
  | ItemDetailsQuantityResponseDto
  | InventoryItemDetailsResponseDto;

interface ProductsState {
  allItems: ItemDetailsQuantityResponseDto[];
  allSendItems: DisplaySendItem[];
  allReceiveItems: ItemDetailsQuantityResponseDto[];
}

interface ProductsActions {
  setAllItems: (items: ItemDetailsQuantityResponseDto[]) => void;
  setAllSendItems: (items: DisplaySendItem[]) => void;
  setAllReceiveItems: (items: ItemDetailsQuantityResponseDto[]) => void;
  updateItemQuantity: (
    itemDetailsId: string,
    quantities: ItemQuantityUpdate,
  ) => void;
  batchUpdateQuantities: (updates: Map<string, ItemQuantityUpdate>) => void;
  enqueueItemQuantityUpdate: (payload: ItemQuantityMessageDto) => void;
  flushItemQuantityUpdates: () => void;
}

const calculatePriceRanges = (
  items: DisplaySendItem[],
  priceField: "sellPrice" | "buyPrice",
) => {
  if (!items || items.length === 0) {
    return { highestPrice: 100, lowestPrice: 1 };
  }

  const highestPriceDecimal = items.reduce((maxDecimal, item) => {
    const raw = item.currentPrices ? (item.currentPrices[priceField] ?? 1) : 1;
    const currentPriceDecimal = new Decimal(raw || 1);
    return currentPriceDecimal.greaterThan(maxDecimal)
      ? currentPriceDecimal
      : maxDecimal;
  }, new Decimal(1));

  const lowestPriceDecimal = items.reduce((minDecimal, item) => {
    const raw = item.currentPrices ? (item.currentPrices[priceField] ?? 1) : 1;
    const currentPriceDecimal = new Decimal(raw || 1);
    return currentPriceDecimal.lessThan(minDecimal) &&
      currentPriceDecimal.greaterThan(0)
      ? currentPriceDecimal
      : minDecimal;
  }, new Decimal(1));

  const highestPriceNumber =
    highestPriceDecimal.toNearest(1, Decimal.ROUND_UP).toNumber() || 100;
  const lowestPriceNumber = lowestPriceDecimal.toNumber() || 1;

  return { highestPrice: highestPriceNumber, lowestPrice: lowestPriceNumber };
};

export const useProductsStore = create<ProductsState & ProductsActions>(
  (set, get) => ({
    allItems: [],
    allSendItems: [],
    allReceiveItems: [],
    setAllItems: (items) => set(() => ({ allItems: items })),
    setAllSendItems: (items) =>
      set(() => {
        const { highestPrice: newHigh, lowestPrice: newLow } =
          calculatePriceRanges(items, "buyPrice");
        const filterState = useProductFiltersStore.getState();
        // Only update filter store when the price bounds actually changed.
        // The setters overwrite the user's active filter selection, so calling
        // them unnecessarily (e.g. on SSE quantity updates) resets filters.
        if (newHigh !== filterState.sendHighestPrice) {
          filterState.setSendHighestPrice(newHigh);
        }
        if (newLow !== filterState.sendLowestPrice) {
          filterState.setSendLowestPrice(newLow);
        }
        return { allSendItems: items };
      }),
    setAllReceiveItems: (items) =>
      set(() => {
        const { highestPrice: newHigh, lowestPrice: newLow } =
          calculatePriceRanges(items, "sellPrice");
        const filterState = useProductFiltersStore.getState();
        if (newHigh !== filterState.receiveHighestPrice) {
          filterState.setReceiveHighestPrice(newHigh);
        }
        if (newLow !== filterState.receiveLowestPrice) {
          filterState.setReceiveLowestPrice(newLow);
        }
        return { allReceiveItems: items };
      }),
    updateItemQuantity: (itemDetailsId, quantities) =>
      set((state) => {
        const result: Partial<ProductsState> = {};
        if (state.allItems.findIndex((i) => i.id === itemDetailsId) !== -1) {
          result.allItems = state.allItems.map((item) =>
            item.id === itemDetailsId ? { ...item, ...quantities } : item,
          );
        }
        if (
          state.allSendItems.findIndex((i) => i.id === itemDetailsId) !== -1
        ) {
          result.allSendItems = state.allSendItems.map((item) =>
            item.id === itemDetailsId ? { ...item, ...quantities } : item,
          );
        }
        if (
          state.allReceiveItems.findIndex((i) => i.id === itemDetailsId) !== -1
        ) {
          result.allReceiveItems = state.allReceiveItems.map((item) =>
            item.id === itemDetailsId ? { ...item, ...quantities } : item,
          );
        }
        return Object.keys(result).length > 0 ? result : state;
      }),
    batchUpdateQuantities: (updates) =>
      set((state) => {
        if (updates.size === 0) return state;
        return {
          allItems: state.allItems.map((item) => {
            const quantities = updates.get(item.id);
            return quantities ? { ...item, ...quantities } : item;
          }),
          allSendItems: state.allSendItems.map((item) => {
            const quantities = updates.get(item.id);
            return quantities ? { ...item, ...quantities } : item;
          }),
          allReceiveItems: state.allReceiveItems.map((item) => {
            const quantities = updates.get(item.id);
            return quantities ? { ...item, ...quantities } : item;
          }),
        };
      }),
    enqueueItemQuantityUpdate: ({
      itemDetailsId,
      appAvailableQuantity,
      userAvailableQuantity,
    }) => {
      pendingUpdates.set(itemDetailsId, {
        appAvailableQuantity,
        userAvailableQuantity,
      });
      if (!flushTimer) {
        flushTimer = setTimeout(get().flushItemQuantityUpdates, BATCH_FLUSH_MS);
      }
    },
    flushItemQuantityUpdates: () => {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (pendingUpdates.size === 0) return;

      get().batchUpdateQuantities(pendingUpdates);

      // Dispatch events for cart clamping (lightweight listeners).
      for (const [itemDetailsId, quantities] of pendingUpdates) {
        window.dispatchEvent(
          new CustomEvent(ITEM_QUANTITY_UPDATE, {
            detail: { itemDetailsId, ...quantities },
          }),
        );
      }

      pendingUpdates.clear();
    },
  }),
);
