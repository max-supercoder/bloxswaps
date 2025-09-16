import { InventoryItem } from '@web/src/@types/api.responses';
import Decimal from 'decimal.js';
import type { LucideIcon } from 'lucide-react';
import { ArrowDownAZ, ArrowDownNarrowWide, ArrowUpAZ, ArrowUpNarrowWide } from 'lucide-react';
import { create } from 'zustand';

export interface Filter {
  rarity: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
  displayedSearchQuery: string;
}

export type SortOption = {
  id: string;
  label: string;
  sortFn: (a: InventoryItem, b: InventoryItem) => number;
  icon?: LucideIcon;
};

export const createSortOptions = (isBuyingSide = false): SortOption[] => [
  {
    id: 'price_high',
    label: 'Price: High',
    icon: ArrowUpNarrowWide,
    sortFn: (a, b) => {
      const priceField = isBuyingSide ? 'buyPrice' : 'sellPrice';
      const priceA = new Decimal(a.currentPrices ? a.currentPrices[priceField] : 0);
      const priceB = new Decimal(b.currentPrices ? b.currentPrices[priceField] : 0);
      return priceB.comparedTo(priceA);
    },
  },
  {
    id: 'price_low',
    label: 'Price: Low',
    icon: ArrowDownNarrowWide,
    sortFn: (a, b) => {
      const priceField = isBuyingSide ? 'buyPrice' : 'sellPrice';
      const priceA = new Decimal(a.currentPrices ? a.currentPrices[priceField] : 0);
      const priceB = new Decimal(b.currentPrices ? b.currentPrices[priceField] : 0);
      return priceA.comparedTo(priceB);
    },
  },
  {
    id: 'name_asc',
    label: 'Name: A-Z',
    icon: ArrowDownAZ,
    sortFn: (a, b) => a.displayName.localeCompare(b.displayName),
  },
  {
    id: 'name_desc',
    label: 'Name: Z-A',
    icon: ArrowUpAZ,
    sortFn: (a, b) => b.displayName.localeCompare(a.displayName),
  },
];

export const SORT_OPTIONS = createSortOptions();
export const DEFAULT_SORT_OPTION: SortOption = SORT_OPTIONS.at(0) as SortOption;

const DEFAULT_FILTER: Omit<Filter, 'price' | 'displayedSearchQuery'> & {
  price: { min: number };
  displayedSearchQuery: string;
} = {
  rarity: [],
  price: { min: 0 },
  searchQuery: '',
  sortBy: DEFAULT_SORT_OPTION,
  displayedSearchQuery: '',
};

interface ProductFiltersState {
  filters: {
    send: Filter;
    receive: Filter;
  };
  sendHighestPrice: number;
  receiveHighestPrice: number;
}

interface ProductFiltersActions {
  setFilters: (filters: { send: Filter; receive: Filter }) => void;
  resetFilters: () => void;
  setSendHighestPrice: (price: number) => void;
  setReceiveHighestPrice: (price: number) => void;
}

const clampMin = (min: number, max: number) => (min > max ? 0 : min);

export const useProductFiltersStore = create<ProductFiltersState & ProductFiltersActions>(
  (set) => ({
    filters: {
      send: {
        ...DEFAULT_FILTER,
        price: { ...DEFAULT_FILTER.price, max: 100 },
        displayedSearchQuery: '',
      },
      receive: {
        ...DEFAULT_FILTER,
        price: { ...DEFAULT_FILTER.price, max: 100 },
        displayedSearchQuery: '',
      },
    },
    sendHighestPrice: 100,
    receiveHighestPrice: 100,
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
            displayedSearchQuery: '',
          },
          receive: {
            ...DEFAULT_FILTER,
            price: {
              min: 0,
              max: state.receiveHighestPrice,
            },
            displayedSearchQuery: '',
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
  })
);
