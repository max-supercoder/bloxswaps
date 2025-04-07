import { InventoryItem } from '@web/src/@types/api.responses';
import Decimal from 'decimal.js';
import { create } from 'zustand';

interface ItemWithMaxQuantity extends InventoryItem {
  maxQuantity: number;
}

interface Filter {
  rarity: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
}

export type SortOption = {
  id: string;
  label: string;
  sortFn: (a: InventoryItem, b: InventoryItem) => number;
};

export const SORT_OPTIONS: SortOption[] = [
  {
    id: 'price_high',
    label: 'Price: Highest First',
    sortFn: (a, b) => {
      const priceA = new Decimal(a.itemDetails.prices[0]?.sellPrice ?? 0);
      const priceB = new Decimal(b.itemDetails.prices[0]?.sellPrice ?? 0);
      return priceB.comparedTo(priceA);
    },
  },
  {
    id: 'price_low',
    label: 'Price: Lowest First',
    sortFn: (a, b) => {
      const priceA = new Decimal(a.itemDetails.prices[0]?.sellPrice ?? 0);
      const priceB = new Decimal(b.itemDetails.prices[0]?.sellPrice ?? 0);
      return priceA.comparedTo(priceB);
    },
  },
  {
    id: 'name_asc',
    label: 'Name: A-Z',
    sortFn: (a, b) =>
      (a.itemDetails.displayName || '').localeCompare(b.itemDetails.displayName || ''),
  },
  {
    id: 'name_desc',
    label: 'Name: Z-A',
    sortFn: (a, b) =>
      (b.itemDetails.displayName || '').localeCompare(a.itemDetails.displayName || ''),
  },
];

// Default sort option
export const DEFAULT_SORT_OPTION: SortOption = SORT_OPTIONS.at(0) as SortOption;

type ProductsState = {
  allSendItems: InventoryItem[];
  allReceiveItems: InventoryItem[];

  filters: {
    send: Filter;
    receive: Filter;
  };
  selectedSendItems: ItemWithMaxQuantity[];
  selectedReceiveItems: ItemWithMaxQuantity[];
  setAllSendItems: (items: InventoryItem[]) => void;
  setAllReceiveItems: (items: InventoryItem[]) => void;
  setFilters: (filters: { send: Filter; receive: Filter }) => void;
  setSelectedSendItems: (items: ItemWithMaxQuantity[]) => void;
  setSelectedReceiveItems: (items: ItemWithMaxQuantity[]) => void;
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
};

export const useProductsStore = create<ProductsState>((set) => {
  // Calculate initial maximum price
  const calculateMaxPrice = (items: InventoryItem[]) => {
    if (!items || items.length === 0) {
      return 100; // Default value
    }

    // Find the highest price using Decimal for comparison, then convert to number
    const highestPriceDecimal = items.reduce(
      (maxDecimal, item) => {
        const currentPriceDecimal = new Decimal(item.itemDetails.prices[0]?.sellPrice ?? 0);
        // Compare Decimals
        return currentPriceDecimal.greaterThan(maxDecimal) ? currentPriceDecimal : maxDecimal;
      },
      new Decimal(0) // Initial value as Decimal
    );

    const highestPriceNumber = highestPriceDecimal.toNumber(); // Convert final Decimal to number

    // Round up to nearest 1 and add a 20% buffer using standard numbers
    return Math.ceil(highestPriceNumber * 1.2);
  };

  return {
    // Initial state
    allSendItems: [],
    allReceiveItems: [],
    selectedSendItems: [],
    selectedReceiveItems: [],
    filters: {
      send: {
        rarity: [],
        price: { min: 0, max: 100 }, // Start with default max
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
      receive: {
        rarity: [],
        price: { min: 0, max: 100 }, // Start with default max
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
    },

    // Setters
    setAllReceiveItems: (items: InventoryItem[]) =>
      set((state) => ({
        allReceiveItems: items,
        filters: {
          ...state.filters,
          receive: {
            ...state.filters.receive,
            price: {
              ...state.filters.receive.price,
              max: calculateMaxPrice(items),
            },
          },
        },
      })),
    setAllSendItems: (items: InventoryItem[]) =>
      set(() => ({
        allSendItems: items,
      })),
    setFilters: (filters: { send: Filter; receive: Filter }) => set(() => ({ filters })),
    setSelectedSendItems: (items: ItemWithMaxQuantity[]) =>
      set(() => ({ selectedSendItems: items })),
    setSelectedReceiveItems: (items: ItemWithMaxQuantity[]) =>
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

        if (existingItem.quantity > 1) {
          const newItems = [...state.selectedSendItems];
          newItems[index] = {
            ...item,
            quantity: existingItem.quantity - 1,
            maxQuantity: item.quantity,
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

        if (existingItem.quantity > 1) {
          const newItems = [...state.selectedReceiveItems];
          newItems[index] = {
            ...item,
            quantity: existingItem.quantity - 1,
            maxQuantity: item.quantity,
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
        if (index === -1 || !existingItem || existingItem.quantity >= existingItem.maxQuantity)
          return state;

        const newItems = [...state.selectedSendItems];
        newItems[index] = {
          ...item,
          maxQuantity: item.quantity,
          quantity: existingItem.quantity + 1,
        };
        return { selectedSendItems: newItems };
      }),

    increaseReceiveItemQuantity: (item) =>
      set((state) => {
        const index = state.selectedReceiveItems.findIndex((itm) => itm.id === item.id);
        const existingItem = state.selectedReceiveItems[index];
        if (index === -1 || !existingItem || existingItem.quantity >= existingItem.maxQuantity)
          return state;

        const newItems = [...state.selectedReceiveItems];
        newItems[index] = {
          ...item,
          maxQuantity: item.quantity,
          quantity: existingItem.quantity + 1,
        };
        return { selectedReceiveItems: newItems };
      }),

    addSendItem: (item) =>
      set((state) => {
        const exists = state.selectedSendItems.some((it) => it.id === item.id);
        if (exists) return state;
        return {
          selectedSendItems: [
            ...state.selectedSendItems,
            { ...item, maxQuantity: item.quantity, quantity: 1 },
          ],
        };
      }),

    addReceiveItem: (item) =>
      set((state) => {
        const exists = state.selectedReceiveItems.some((it) => it.id === item.id);
        if (exists) return state;
        return {
          selectedReceiveItems: [
            ...state.selectedReceiveItems,
            { ...item, maxQuantity: item.quantity, quantity: 1 },
          ],
        };
      }),
  };
});
