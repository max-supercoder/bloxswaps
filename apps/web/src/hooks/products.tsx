import { Item } from '@web/src/data/mockData';
import { create } from 'zustand';

interface ItemWithMaxQuantity extends Item {
  maxQuantity: number;
}

type ProductsState = {
  selectedSendItems: ItemWithMaxQuantity[];
  selectedReceiveItems: ItemWithMaxQuantity[];
  setSelectedSendItems: (items: ItemWithMaxQuantity[]) => void;
  setSelectedReceiveItems: (items: ItemWithMaxQuantity[]) => void;
  removeItemFromSendItems: (item: Item) => void;
  removeItemFromReceiveItems: (item: Item) => void;
  clearSelectedSendItems: () => void;
  clearSelectedReceiveItems: () => void;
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
}));
