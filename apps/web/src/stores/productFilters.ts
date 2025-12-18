import type { Icon } from "@phosphor-icons/react";
import { SortAscendingIcon, SortDescendingIcon, SquaresFourIcon } from "@phosphor-icons/react";
import { InventoryItem } from "@web/src/@types/api.responses";
import Decimal from "decimal.js";

import { MessageKeys, Messages } from "next-intl";
import { create } from "zustand";

export interface Filter {
  rarity: string[];
  type: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
  displayedSearchQuery: string;
}

export type SortOption = {
  id: string;
  labelKey: MessageKeys<
    Messages,
    | "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_HIGH"
    | "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_LOW"
    | "PAGES.TRADE.SEARCH_CARD.SORT.NAME_ASC"
    | "PAGES.TRADE.SEARCH_CARD.SORT.NAME_DESC"
    | "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_HIGH"
    | "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_LOW"
  >;
  sortFn: (a: InventoryItem, b: InventoryItem) => number;
  icon?: Icon;
};

export const createSortOptions = (isBuyingSide = false): SortOption[] =>
  [
    {
      id: "price_high",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_HIGH",
      icon: SortAscendingIcon,
      sortFn: (a, b) => {
        const priceField = isBuyingSide ? "buyPrice" : "sellPrice";
        const priceA = new Decimal(a.currentPrices ? a.currentPrices[priceField] : 0);
        const priceB = new Decimal(b.currentPrices ? b.currentPrices[priceField] : 0);
        return priceB.comparedTo(priceA);
      },
    },
    {
      id: "price_low",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.PRICE_LOW",
      icon: SortDescendingIcon,
      sortFn: (a, b) => {
        const priceField = isBuyingSide ? "buyPrice" : "sellPrice";
        const priceA = new Decimal(a.currentPrices ? a.currentPrices[priceField] : 0);
        const priceB = new Decimal(b.currentPrices ? b.currentPrices[priceField] : 0);
        return priceA.comparedTo(priceB);
      },
    },
    {
      id: "name_asc",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.NAME_ASC",
      icon: SortAscendingIcon,
      sortFn: (a, b) => a.displayName.localeCompare(b.displayName),
    },
    {
      id: "name_desc",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.NAME_DESC",
      icon: SortDescendingIcon,
      sortFn: (a, b) => b.displayName.localeCompare(a.displayName),
    },
    {
      id: "stock_high",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_HIGH",
      icon: SquaresFourIcon,
      sortFn: (a, b) => {
        const quantityA = typeof a.availableQuantity === "number" ? a.availableQuantity : 0;
        const quantityB = typeof b.availableQuantity === "number" ? b.availableQuantity : 0;
        if (quantityA === quantityB) {
          return 0;
        }
        return quantityB - quantityA;
      },
    },
    {
      id: "stock_low",
      labelKey: "PAGES.TRADE.SEARCH_CARD.SORT.STOCK_LOW",
      icon: SquaresFourIcon,
      sortFn: (a, b) => {
        const quantityA = typeof a.availableQuantity === "number" ? a.availableQuantity : 0;
        const quantityB = typeof b.availableQuantity === "number" ? b.availableQuantity : 0;
        if (quantityA === quantityB) {
          return 0;
        }
        return quantityA - quantityB;
      },
    },
  ] as const;

export const SORT_OPTIONS = createSortOptions();
export const DEFAULT_SORT_OPTION: SortOption = SORT_OPTIONS.at(0) as SortOption;

const DEFAULT_FILTER: Omit<Filter, "price" | "displayedSearchQuery"> & {
  price: { min: number };
  displayedSearchQuery: string;
} = {
  rarity: [],
  type: [],
  price: { min: 0 },
  searchQuery: "",
  sortBy: DEFAULT_SORT_OPTION,
  displayedSearchQuery: "",
};

interface ProductFiltersState {
  filters: {
    send: Filter;
    receive: Filter;
  };
  sendHighestPrice: number;
  receiveHighestPrice: number;
  sendLowestPrice: number;
  receiveLowestPrice: number;
}

interface ProductFiltersActions {
  setFilters: (filters: { send: Filter; receive: Filter }) => void;
  resetFilters: () => void;
  setSendHighestPrice: (price: number) => void;
  setReceiveHighestPrice: (price: number) => void;
  setSendLowestPrice: (price: number) => void;
  setReceiveLowestPrice: (price: number) => void;
}

const clampMin = (min: number, max: number) => (min > max ? 1 : min);

export const useProductFiltersStore = create<ProductFiltersState & ProductFiltersActions>(
  (set) => ({
    filters: {
      send: {
        ...DEFAULT_FILTER,
        price: { ...DEFAULT_FILTER.price, max: 100 },
        displayedSearchQuery: "",
      },
      receive: {
        ...DEFAULT_FILTER,
        price: { ...DEFAULT_FILTER.price, max: 100 },
        displayedSearchQuery: "",
      },
    },
    sendHighestPrice: 100,
    receiveHighestPrice: 100,
    sendLowestPrice: 1,
    receiveLowestPrice: 1,
    setFilters: (filters) => set(() => ({ filters })),
    resetFilters: () =>
      set((state) => ({
        filters: {
          send: {
            ...DEFAULT_FILTER,
            price: {
              min: 0,
              max: state.sendHighestPrice,
            },
            displayedSearchQuery: "",
          },
          receive: {
            ...DEFAULT_FILTER,
            price: {
              min: 0,
              max: state.receiveHighestPrice,
            },
            displayedSearchQuery: "",
          },
        },
      })),
    setSendHighestPrice: (price) =>
      set((state) => ({
        sendHighestPrice: price,
        filters: {
          ...state.filters,
          send: {
            ...state.filters.send,
            price: {
              ...state.filters.send.price,
              max: price,
              min: clampMin(state.filters.send.price.min, price),
            },
          },
        },
      })),
    setReceiveHighestPrice: (price) =>
      set((state) => ({
        receiveHighestPrice: price,
        filters: {
          ...state.filters,
          receive: {
            ...state.filters.receive,
            price: {
              ...state.filters.receive.price,
              max: price,
              min: clampMin(state.filters.receive.price.min, price),
            },
          },
        },
      })),
    setSendLowestPrice: (price) =>
      set(() => ({
        sendLowestPrice: price,
      })),
    setReceiveLowestPrice: (price) =>
      set(() => ({
        receiveLowestPrice: price,
      })),
  }),
);
