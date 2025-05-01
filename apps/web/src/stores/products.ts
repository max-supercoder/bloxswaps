import { addToast } from '@heroui/react';
import { InventoryItem } from '@web/src/@types/api.responses';
import Decimal from 'decimal.js';
import type { LucideIcon } from 'lucide-react';
import { ArrowDownAZ, ArrowDownNarrowWide, ArrowUpAZ, ArrowUpNarrowWide } from 'lucide-react';
import { create } from 'zustand';

export interface SelectableItem extends InventoryItem {
  maxQuantity: number;
  selectedQuantity: number;
}

interface Filter {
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

// Default sort options
export const SORT_OPTIONS = createSortOptions();

// Default sort option
export const DEFAULT_SORT_OPTION: SortOption = SORT_OPTIONS.at(0) as SortOption;

// Default filter state (base)
const DEFAULT_FILTER: Omit<Filter, 'price' | 'displayedSearchQuery'> & {
  price: { min: number };
  displayedSearchQuery: string;
} = {
  rarity: [],
  price: { min: 0 }, // Max is set dynamically based on items
  searchQuery: '',
  sortBy: DEFAULT_SORT_OPTION,
  displayedSearchQuery: '',
};

type ProductsState = {
  allItems: InventoryItem[];
  allSendItems: InventoryItem[];
  allReceiveItems: InventoryItem[];
  sendHighestPrice: number;
  receiveHighestPrice: number;

  filters: {
    send: Filter;
    receive: Filter;
  };
  selectedSendItems: SelectableItem[];
  selectedReceiveItems: SelectableItem[];

  setAllItems: (items: InventoryItem[]) => void;
  setAllSendItems: (items: InventoryItem[]) => void;
  setAllReceiveItems: (items: InventoryItem[]) => void;
  setFilters: (filters: { send: Filter; receive: Filter }) => void;
  setSelectedSendItems: (items: SelectableItem[]) => void;
  setSelectedReceiveItems: (items: SelectableItem[]) => void;
  removeItemFromSelectedSendItems: (item: InventoryItem) => void;
  removeItemFromSelectedReceiveItems: (item: InventoryItem) => void;
  clearSelectedSendItems: () => void;
  clearSelectedReceiveItems: () => void;
  reduceSendItemQuantity: (item: InventoryItem) => void;
  reduceReceiveItemQuantity: (item: InventoryItem) => void;
  increaseReceiveItemQuantity: (item: InventoryItem) => void;
  increaseSendItemQuantity: (item: InventoryItem) => void;
  addSendItem: (item: InventoryItem) => void;
  addReceiveItem: (item: InventoryItem) => void;
  resetFilters: () => void;
};

// Define calculateMaxPrice outside the store creation to be reusable
const calculateMaxPrice = (items: InventoryItem[]) => {
  if (!items || items.length === 0) {
    return 100; // Default value
  }
  const highestPriceDecimal = items.reduce((maxDecimal, item) => {
    // Assuming sellPrice determines max, adjust if buyPrice is needed for send side max
    const currentPriceDecimal = new Decimal(item.currentPrices ? item.currentPrices.sellPrice : 0);
    return currentPriceDecimal.greaterThan(maxDecimal) ? currentPriceDecimal : maxDecimal;
  }, new Decimal(0));
  const highestPriceNumber = highestPriceDecimal.toNumber();
  // Use Math.max with 1 to ensure max price is at least 1 if items exist but prices are 0 or less
  return Math.max(1, Math.ceil(highestPriceNumber));
};

export const useProductsStore = create<ProductsState>((set) => {
  return {
    // Initial state
    allItems: [],
    allSendItems: [],
    allReceiveItems: [],
    sendHighestPrice: 100, // Initial default
    receiveHighestPrice: 100, // Initial default
    selectedSendItems: [],
    selectedReceiveItems: [],
    filters: {
      send: {
        ...DEFAULT_FILTER,
        price: { ...DEFAULT_FILTER.price, max: 100 }, // Initial max
        displayedSearchQuery: '',
      },
      receive: {
        ...DEFAULT_FILTER,
        price: { ...DEFAULT_FILTER.price, max: 100 }, // Initial max
        displayedSearchQuery: '',
      },
    },

    // Setters
    setAllItems: (items: InventoryItem[]) => set(() => ({ allItems: items })),
    setAllReceiveItems: (items: InventoryItem[]) =>
      set((state) => {
        const newHighestPrice = calculateMaxPrice(items);
        return {
          allReceiveItems: items,
          receiveHighestPrice: newHighestPrice, // Store the calculated highest price
          filters: {
            ...state.filters,
            receive: {
              ...state.filters.receive,
              price: {
                ...state.filters.receive.price,
                max: newHighestPrice, // Set initial filter max to overall highest
              },
            },
          },
        };
      }),
    setAllSendItems: (items: InventoryItem[]) =>
      set((state) => {
        const newHighestPrice = calculateMaxPrice(items);
        return {
          allSendItems: items,
          sendHighestPrice: newHighestPrice, // Store the calculated highest price
          filters: {
            ...state.filters,
            send: {
              ...state.filters.send,
              price: {
                ...state.filters.send.price,
                max: newHighestPrice, // Set initial filter max to overall highest
              },
            },
          },
        };
      }),
    setFilters: (filters: { send: Filter; receive: Filter }) => set(() => ({ filters })),
    setSelectedSendItems: (items: SelectableItem[]) => set(() => ({ selectedSendItems: items })),
    setSelectedReceiveItems: (items: SelectableItem[]) =>
      set(() => ({ selectedReceiveItems: items })),

    removeItemFromSelectedSendItems: (item) =>
      set((state) => ({
        selectedSendItems: state.selectedSendItems.filter((it) => it.id !== item.id),
      })),

    removeItemFromSelectedReceiveItems: (item) =>
      set((state) => ({
        selectedReceiveItems: state.selectedReceiveItems.filter((it) => it.id !== item.id),
      })),

    clearSelectedSendItems: () => set(() => ({ selectedSendItems: [] })),
    clearSelectedReceiveItems: () => set(() => ({ selectedReceiveItems: [] })),

    reduceSendItemQuantity: (item) =>
      set((state) => {
        const index = state.selectedSendItems.findIndex((itm) => itm.id === item.id);
        const existingItem = state.selectedSendItems[index];
        if (index === -1 || !existingItem) return state;

        if (existingItem.selectedQuantity > 1) {
          const newItems = [...state.selectedSendItems];
          newItems[index] = {
            ...item,
            maxQuantity: item.userQuantity,
            selectedQuantity: existingItem.selectedQuantity - 1,
          };
          return { selectedSendItems: newItems };
        }
        return {
          selectedSendItems: state.selectedSendItems.filter((_, i) => i !== index),
        };
      }),

    reduceReceiveItemQuantity: (item) =>
      set((state) => {
        const index = state.selectedReceiveItems.findIndex((itm) => itm.id === item.id);

        const existingItem = state.selectedReceiveItems[index];
        if (index === -1 || !existingItem) return state;

        if (existingItem.selectedQuantity > 1) {
          const newItems = [...state.selectedReceiveItems];
          newItems[index] = {
            ...item,
            selectedQuantity: existingItem.selectedQuantity - 1,
            maxQuantity: item.availableQuantity,
          };
          return { selectedReceiveItems: newItems };
        }

        return {
          selectedReceiveItems: state.selectedReceiveItems.filter((_, i) => i !== index),
        };
      }),

    increaseSendItemQuantity: (item) =>
      set((state) => {
        const index = state.selectedSendItems.findIndex((itm) => itm.id === item.id);
        const existingItem = state.selectedSendItems[index];
        // No max quantity check for send items, but should there be an overstock limit?
        if (index === -1 || !existingItem) return state;

        if (existingItem.selectedQuantity >= existingItem.maxQuantity) {
          addToast({
            title: 'Max items reached',
            description: 'You do not have any more of this item in your inventory',
            color: 'danger',
          });
          return state;
        }
        if (existingItem.selectedQuantity >= existingItem.stockLimit) {
          addToast({
            title: 'Overstock limit reached',
            description: `You can only have ${existingItem.stockLimit}x${existingItem.displayName} in your cart`,
            color: 'danger',
          });
          return state;
        }
        const newItems = [...state.selectedSendItems];
        newItems[index] = {
          ...item,
          selectedQuantity: existingItem.selectedQuantity + 1,
          maxQuantity: item.userQuantity,
        };
        return { selectedSendItems: newItems };
      }),

    increaseReceiveItemQuantity: (item) => {
      set((state) => {
        const index = state.selectedReceiveItems.findIndex((itm) => itm.id === item.id);
        const existingItem = state.selectedReceiveItems[index];

        if (
          index === -1 ||
          !existingItem ||
          existingItem.selectedQuantity >= existingItem.maxQuantity
        )
          return state;

        const newItems = [...state.selectedReceiveItems];
        newItems[index] = {
          ...item,
          // in case the item is a user inventory item, we need to use the quantity from the user inventory
          maxQuantity: item.availableQuantity,
          selectedQuantity: existingItem.selectedQuantity + 1,
        };
        return { selectedReceiveItems: newItems };
      });
    },

    addSendItem: (item) =>
      set((state) => {
        const exists = state.selectedSendItems.some((it) => it.id === item.id);
        // Prevent adding if item already exists or if the limit of 4 items is reached
        if (exists || state.selectedSendItems.length >= 4) {
          addToast({
            title: 'Max items reached',
            description: 'You can only have 4 items in per cart',
            color: 'danger',
          });
          return state;
        }
        return {
          selectedSendItems: [
            ...state.selectedSendItems,
            { ...item, maxQuantity: item.userQuantity, selectedQuantity: 1 },
          ],
        };
      }),

    addReceiveItem: (item) =>
      set((state) => {
        const exists = state.selectedReceiveItems.some((it) => it.id === item.id);
        // Prevent adding if item already exists or if the limit of 4 items is reached
        if (exists || state.selectedReceiveItems.length >= 4) {
          addToast({
            title: 'Max items reached',
            description: 'You can only have 4 items in per cart',
            color: 'danger',
          });
          return state;
        }
        return {
          selectedReceiveItems: [
            ...state.selectedReceiveItems,
            { ...item, maxQuantity: item.availableQuantity, selectedQuantity: 1 },
          ],
        };
      }),

    resetFilters: () =>
      set((state) => ({
        filters: {
          send: {
            ...DEFAULT_FILTER,
            price: {
              min: 0,
              max: state.sendHighestPrice, // Reset max based on current highest price
            },
            displayedSearchQuery: '',
          },
          receive: {
            ...DEFAULT_FILTER,
            price: {
              min: 0,
              max: state.receiveHighestPrice, // Reset max based on current highest price
            },
            displayedSearchQuery: '',
          },
        },
      })),
  };
});
