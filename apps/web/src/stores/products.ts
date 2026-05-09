import type { InventoryItem } from "@web/src/@types/api.responses";
import Decimal from "decimal.js";
import { create } from "zustand";
import { useProductFiltersStore } from "./productFilters";

interface ProductsState {
  allItems: InventoryItem[];
  allSendItems: InventoryItem[];
  allReceiveItems: InventoryItem[];
}

interface ProductsActions {
  setAllItems: (items: InventoryItem[]) => void;
  setAllSendItems: (items: InventoryItem[]) => void;
  setAllReceiveItems: (items: InventoryItem[]) => void;
  updateItemQuantity: (
    itemDetailsId: string,
    availableQuantity: number,
  ) => void;
  batchUpdateQuantities: (updates: Map<string, number>) => void;
}

const calculatePriceRanges = (
  items: InventoryItem[],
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
  (set) => ({
    allItems: [],
    allSendItems: [],
    allReceiveItems: [],
    setAllItems: (items: InventoryItem[]) => set(() => ({ allItems: items })),
    setAllSendItems: (items: InventoryItem[]) =>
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
    setAllReceiveItems: (items: InventoryItem[]) =>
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
    updateItemQuantity: (itemDetailsId, availableQuantity) =>
      set((state) => {
        const result: Partial<ProductsState> = {};
        for (const key of [
          "allItems",
          "allSendItems",
          "allReceiveItems",
        ] as const) {
          const arr = state[key];
          const idx = arr.findIndex((item) => item.id === itemDetailsId);
          if (idx !== -1) {
            const existing = arr[idx] as InventoryItem;
            const updated = [...arr];
            updated[idx] = { ...existing, availableQuantity };
            result[key] = updated;
          }
        }
        return Object.keys(result).length > 0 ? result : state;
      }),
    batchUpdateQuantities: (updates) =>
      set((state) => {
        if (updates.size === 0) return state;
        const mapItems = (items: InventoryItem[]) =>
          items.map((item) => {
            const qty = updates.get(item.id);
            return qty !== undefined
              ? { ...item, availableQuantity: qty }
              : item;
          });
        return {
          allItems: mapItems(state.allItems),
          allSendItems: mapItems(state.allSendItems),
          allReceiveItems: mapItems(state.allReceiveItems),
        };
      }),
  }),
);
