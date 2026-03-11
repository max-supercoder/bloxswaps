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
        const { highestPrice: newHighestPrice, lowestPrice: newLowestPrice } =
          calculatePriceRanges(items, "buyPrice");
        useProductFiltersStore.getState().setSendHighestPrice(newHighestPrice);
        useProductFiltersStore.getState().setSendLowestPrice(newLowestPrice);
        return { allSendItems: items };
      }),
    setAllReceiveItems: (items: InventoryItem[]) =>
      set(() => {
        const { highestPrice: newHighestPrice, lowestPrice: newLowestPrice } =
          calculatePriceRanges(items, "sellPrice");
        useProductFiltersStore
          .getState()
          .setReceiveHighestPrice(newHighestPrice);
        useProductFiltersStore.getState().setReceiveLowestPrice(newLowestPrice);
        return { allReceiveItems: items };
      }),
    updateItemQuantity: (itemDetailsId, availableQuantity) =>
      set((state) => {
        const updateItem = (item: InventoryItem) =>
          item.id === itemDetailsId ? { ...item, availableQuantity } : item;
        return {
          allItems: state.allItems.map(updateItem),
          allReceiveItems: state.allReceiveItems.map(updateItem),
        };
      }),
  }),
);
