import { InventoryItem } from '@web/src/@types/api.responses';
import Decimal from 'decimal.js';
import { create } from 'zustand';
import { useProductFiltersStore } from './productFilters';

interface ProductsState {
  allItems: InventoryItem[];
  allSendItems: InventoryItem[];
  allReceiveItems: InventoryItem[];
}

interface ProductsActions {
  setAllItems: (items: InventoryItem[]) => void;
  setAllSendItems: (items: InventoryItem[]) => void;
  setAllReceiveItems: (items: InventoryItem[]) => void;
}

const calculateMaxPrice = (items: InventoryItem[], priceField: 'sellPrice' | 'buyPrice') => {
  if (!items || items.length === 0) {
    return 100;
  }

  const highestPriceDecimal = items.reduce((maxDecimal, item) => {
    const raw = item.currentPrices ? (item.currentPrices[priceField] ?? 0) : 0;
    const currentPriceDecimal = new Decimal(raw || 0);
    return currentPriceDecimal.greaterThan(maxDecimal) ? currentPriceDecimal : maxDecimal;
  }, new Decimal(0));

  const highestPriceNumber = highestPriceDecimal.toNumber();
  return Math.max(1, Math.ceil(highestPriceNumber));
};

export const useProductsStore = create<ProductsState & ProductsActions>((set) => ({
  allItems: [],
  allSendItems: [],
  allReceiveItems: [],
  setAllItems: (items: InventoryItem[]) => set(() => ({ allItems: items })),
  setAllSendItems: (items: InventoryItem[]) =>
    set(() => {
      const newHighestPrice = calculateMaxPrice(items, 'buyPrice');
      useProductFiltersStore.getState().setSendHighestPrice(newHighestPrice);
      return { allSendItems: items };
    }),
  setAllReceiveItems: (items: InventoryItem[]) =>
    set(() => {
      const newHighestPrice = calculateMaxPrice(items, 'sellPrice');
      useProductFiltersStore.getState().setReceiveHighestPrice(newHighestPrice);
      return { allReceiveItems: items };
    }),
}));
