import { ClientData, Item, data } from '@web/src/data/mockData';
import { create } from 'zustand';

interface ItemWithMaxQuantity extends Item {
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
  sortFn: (a: ClientData, b: ClientData) => number;
};

export const SORT_OPTIONS: SortOption[] = [
  {
    id: 'price_high',
    label: 'Price: Highest First',
    sortFn: (a, b) => (b.item.price || 0) - (a.item.price || 0),
  },
  {
    id: 'price_low',
    label: 'Price: Lowest First',
    sortFn: (a, b) => (a.item.price || 0) - (b.item.price || 0),
  },
  {
    id: 'name_asc',
    label: 'Name: A-Z',
    sortFn: (a, b) => (a.item.title || '').localeCompare(b.item.title || ''),
  },
  {
    id: 'name_desc',
    label: 'Name: Z-A',
    sortFn: (a, b) => (b.item.title || '').localeCompare(a.item.title || ''),
  },
];

// Default sort option
export const DEFAULT_SORT_OPTION: SortOption = SORT_OPTIONS.at(0) as SortOption;

type ProductsState = {
  allSendItems: ClientData[];
  allReceiveItems: ClientData[];
  filters: {
    send: Filter;
    receive: Filter;
  };
  selectedSendItems: ItemWithMaxQuantity[];
  selectedReceiveItems: ItemWithMaxQuantity[];
  setFilters: (filters: { send: Filter; receive: Filter }) => void;
  setSelectedSendItems: (items: ItemWithMaxQuantity[]) => void;
  setSelectedReceiveItems: (items: ItemWithMaxQuantity[]) => void;
  removeItemFromSelectedSendItems: (item: Item) => void;
  removeItemFromSelectedReceiveItems: (item: Item) => void;
  clearSelectedSendItems: () => void;
  clearSelectedReceiveItems: () => void;
  reduceSendItemQuantity: (item: Item) => void;
  reduceReceiveItemQuantity: (item: Item) => void;
  increaseReceiveItemQuantity: (item: Item) => void;
  increaseSendItemQuantity: (item: Item) => void;
  addSendItem: (item: Item) => void;
  addReceiveItem: (item: Item) => void;
  fetchItems: () => Promise<void>;
};

const getSendItems = async () => {
  // temporary mock data
  return data;
};

const getReceiveItems = async () => {
  // temporary mock data
  return data;
};

export const useProductsStore = create<ProductsState>((set) => {
  // Calculate initial maximum price
  const calculateMaxPrice = () => {
    if (!data || data.length === 0) {
      return 100; // Default value
    }

    // Find the highest price
    const highestPrice = data.reduce((max, item) => {
      const price = item.item.price || 0;
      return price > max ? price : max;
    }, 0);

    // Round up to nearest 1 and add a 20% buffer
    return Math.ceil(highestPrice * 1.2);
  };

  const initialMaxPrice = calculateMaxPrice();

  return {
    // Initial state
    allSendItems: [],
    allReceiveItems: [],
    selectedSendItems: [],
    selectedReceiveItems: [],
    filters: {
      send: {
        rarity: [],
        price: { min: 0, max: initialMaxPrice },
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
      receive: {
        rarity: [],
        price: { min: 0, max: initialMaxPrice },
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
    },

    // Setters
    setFilters: (filters: { send: Filter; receive: Filter }) => set(() => ({ filters })),
    setAllSendItems: (items: ClientData[]) => set(() => ({ allSendItems: items })),
    setAllReceiveItems: (items: ClientData[]) => set(() => ({ allReceiveItems: items })),

    setSelectedSendItems: (items: ItemWithMaxQuantity[]) =>
      set(() => ({ selectedSendItems: items })),
    setSelectedReceiveItems: (items: ItemWithMaxQuantity[]) =>
      set(() => ({ selectedReceiveItems: items })),

    removeItemFromSelectedSendItems: (item) =>
      set((state) => ({
        selectedSendItems: state.selectedSendItems.filter((it) => it.title !== item.title),
      })),

    removeItemFromSelectedReceiveItems: (item) =>
      set((state) => ({
        selectedReceiveItems: state.selectedReceiveItems.filter((it) => it.title !== item.title),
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
        const exists = state.selectedSendItems.some((it) => it.title === item.title);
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
        const exists = state.selectedReceiveItems.some((it) => it.title === item.title);
        if (exists) return state;
        return {
          selectedReceiveItems: [
            ...state.selectedReceiveItems,
            { ...item, maxQuantity: item.quantity, quantity: 1 },
          ],
        };
      }),

    fetchItems: async () => {
      const sendItems = await getSendItems();
      const receiveItems = await getReceiveItems();
      set({
        allSendItems: sendItems,
        allReceiveItems: receiveItems,
      });
    },
  };
});

// Auto-fetch on store creation if desired
useProductsStore.getState().fetchItems();
