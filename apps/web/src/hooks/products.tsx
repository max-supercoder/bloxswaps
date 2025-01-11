import { Item } from '@web/src/data/mockData';
import { create } from 'zustand';

type ProductsState = {
  selectedSendItems: Item[];
  selectedReceiveItems: Item[];
  setSelectedSendItems: (items: Item[]) => void;
  setSelectedReceiveItems: (items: Item[]) => void;
  removeItemFromSendItems: (item: Item) => void;
  removeItemFromReceiveItems: (item: Item) => void;
  reduceSendItemQuantity: (item: Item) => void;
  reduceReceiveItemQuantity: (item: Item) => void;
  increaseReceiveItemQuantity: (item: Item) => void;
  increaseSendItemQuantity: (item: Item) => void;
  addSendItem: (item: Item) => void;
  addReceiveItem: (item: Item) => void;
};

export const useProductsStore = create<ProductsState>((set) => ({
  selectedSendItems: [],
  selectedReceiveItems: [],

  setSelectedSendItems: (items) => set(() => ({ selectedSendItems: items })),
  setSelectedReceiveItems: (items) => set(() => ({ selectedReceiveItems: items })),

  removeItemFromSendItems: (item) =>
    set((state) => ({
      selectedSendItems: state.selectedSendItems.filter((it) => it.title !== item.title),
    })),

  removeItemFromReceiveItems: (item) =>
    set((state) => ({
      selectedReceiveItems: state.selectedReceiveItems.filter((it) => it.title !== item.title),
    })),

  reduceSendItemQuantity: (item) =>
    set((state) => {
      const index = state.selectedSendItems.indexOf(item);
      const existingItem = state.selectedSendItems[index];
      if (index === -1 || !existingItem) return state;

      if (existingItem.quantity > 1) {
        const newItems = [...state.selectedSendItems];
        newItems[index] = {
          ...item,
          quantity: existingItem.quantity - 1,
        };
        return { selectedSendItems: newItems };
      }
      return {
        selectedSendItems: state.selectedSendItems.filter((_, i) => i !== index),
      };
    }),

  reduceReceiveItemQuantity: (item) =>
    set((state) => {
      const index = state.selectedReceiveItems.indexOf(item);
      const existingItem = state.selectedReceiveItems[index];
      if (index === -1 || !existingItem) return state;

      if (existingItem.quantity > 1) {
        const newItems = [...state.selectedReceiveItems];
        newItems[index] = {
          ...item,
          quantity: existingItem.quantity - 1,
        };
        return { selectedReceiveItems: newItems };
      }
      return {
        selectedReceiveItems: state.selectedReceiveItems.filter((_, i) => i !== index),
      };
    }),

  increaseSendItemQuantity: (item) =>
    set((state) => {
      const index = state.selectedSendItems.indexOf(item);
      const existingItem = state.selectedSendItems[index];
      if (index === -1 || !existingItem) return state;

      const newItems = [...state.selectedSendItems];
      newItems[index] = {
        ...item,
        quantity: existingItem.quantity + 1,
      };
      return { selectedSendItems: newItems };
    }),

  increaseReceiveItemQuantity: (item) =>
    set((state) => {
      const index = state.selectedReceiveItems.indexOf(item);
      const existingItem = state.selectedReceiveItems[index];
      if (index === -1 || !existingItem) return state;

      const newItems = [...state.selectedReceiveItems];
      newItems[index] = {
        ...item,
        quantity: existingItem.quantity + 1,
      };
      return { selectedReceiveItems: newItems };
    }),

  addSendItem: (item) =>
    set((state) => {
      const exists = state.selectedSendItems.some((it) => it.title === item.title);
      if (exists) return state;
      return { selectedSendItems: [...state.selectedSendItems, { ...item, quantity: 1 }] };
    }),

  addReceiveItem: (item) =>
    set((state) => {
      const exists = state.selectedReceiveItems.some((it) => it.title === item.title);
      if (exists) return state;
      return { selectedReceiveItems: [...state.selectedReceiveItems, { ...item, quantity: 1 }] };
    }),
}));
