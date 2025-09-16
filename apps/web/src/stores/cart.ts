import { addToast } from '@heroui/react';
import { InventoryItem } from '@web/src/@types/api.responses';
import { create } from 'zustand';

export interface SelectableItem extends InventoryItem {
  maxQuantity: number;
  selectedQuantity: number;
}

export type MobileCartTab = 'you-offer' | 'you-receive';

type CartSide = 'send' | 'receive';

interface CartReplacementPrompt {
  side: CartSide;
  newItem: SelectableItem;
}

interface CartState {
  selectedSendItems: SelectableItem[];
  selectedReceiveItems: SelectableItem[];
  mobileCartTab: MobileCartTab;
  replacementPrompt: CartReplacementPrompt | null;
}

interface CartActions {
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
  setMobileCartTab: (tab: MobileCartTab) => void;
  closeReplacementPrompt: () => void;
  replaceItem: (targetItemId: string) => void;
}

const createSendSelectable = (item: InventoryItem): SelectableItem => ({
  ...item,
  maxQuantity: item.userQuantity,
  selectedQuantity: 1,
});

const createReceiveSelectable = (item: InventoryItem): SelectableItem => ({
  ...item,
  maxQuantity: item.availableQuantity,
  selectedQuantity: 1,
});

export const useCartStore = create<CartState & CartActions>((set) => ({
  selectedSendItems: [],
  selectedReceiveItems: [],
  mobileCartTab: 'you-offer',
  replacementPrompt: null,
  setSelectedSendItems: (items) => set(() => ({ selectedSendItems: items })),
  setSelectedReceiveItems: (items) => set(() => ({ selectedReceiveItems: items })),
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
  increaseReceiveItemQuantity: (item) =>
    set((state) => {
      const index = state.selectedReceiveItems.findIndex((itm) => itm.id === item.id);
      const existingItem = state.selectedReceiveItems[index];

      if (
        index === -1 ||
        !existingItem ||
        existingItem.selectedQuantity >= existingItem.maxQuantity
      ) {
        return state;
      }

      const newItems = [...state.selectedReceiveItems];
      newItems[index] = {
        ...item,
        maxQuantity: item.availableQuantity,
        selectedQuantity: existingItem.selectedQuantity + 1,
      };
      return { selectedReceiveItems: newItems };
    }),
  addSendItem: (item) =>
    set((state) => {
      const exists = state.selectedSendItems.some((it) => it.id === item.id);
      if (exists) {
        addToast({
          title: 'Item already added',
          description: `${item.displayName} is already in your offer`,
          color: 'warning',
        });
        return state;
      }

      const selectable = createSendSelectable(item);
      if (state.selectedSendItems.length >= 4) {
        return { replacementPrompt: { side: 'send', newItem: selectable } };
      }

      return {
        selectedSendItems: [...state.selectedSendItems, selectable],
        replacementPrompt: null,
      };
    }),
  addReceiveItem: (item) =>
    set((state) => {
      const exists = state.selectedReceiveItems.some((it) => it.id === item.id);
      if (exists) {
        addToast({
          title: 'Item already added',
          description: `${item.displayName} is already in your receive list`,
          color: 'warning',
        });
        return state;
      }

      const selectable = createReceiveSelectable(item);
      if (state.selectedReceiveItems.length >= 4) {
        return { replacementPrompt: { side: 'receive', newItem: selectable } };
      }

      return {
        selectedReceiveItems: [...state.selectedReceiveItems, selectable],
        replacementPrompt: null,
      };
    }),
  setMobileCartTab: (tab) => set(() => ({ mobileCartTab: tab })),
  closeReplacementPrompt: () => set(() => ({ replacementPrompt: null })),
  replaceItem: (targetItemId) =>
    set((state) => {
      const prompt = state.replacementPrompt;
      if (!prompt) {
        return state;
      }

      const { side, newItem } = prompt;
      if (side === 'send') {
        const index = state.selectedSendItems.findIndex((item) => item.id === targetItemId);
        if (index === -1) {
          return { replacementPrompt: null };
        }
        const updated = [...state.selectedSendItems];
        updated[index] = newItem;
        return {
          selectedSendItems: updated,
          replacementPrompt: null,
        };
      }

      const index = state.selectedReceiveItems.findIndex((item) => item.id === targetItemId);
      if (index === -1) {
        return { replacementPrompt: null };
      }
      const updated = [...state.selectedReceiveItems];
      updated[index] = newItem;
      return {
        selectedReceiveItems: updated,
        replacementPrompt: null,
      };
    }),
}));
