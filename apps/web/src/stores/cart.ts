import { addToast } from "@heroui/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { create } from "zustand";

export interface SelectableItem extends InventoryItem {
  maxQuantity: number;
  selectedQuantity: number;
}

export type MobileCartTab = "you-offer" | "you-receive";

type CartSide = "send" | "receive";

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
  setItemQuantity: (side: CartSide, item: InventoryItem, quantity: number) => void;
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

const normalizeQuantity = (quantity: number) => {
  if (!Number.isFinite(quantity)) return NaN;
  return Math.floor(quantity);
};

const applyQuantityChange = (
  state: CartState,
  side: CartSide,
  item: InventoryItem,
  nextQuantity: number,
): CartState | Partial<CartState> => {
  const isSend = side === "send";
  const itemsKey = isSend ? "selectedSendItems" : "selectedReceiveItems";
  const items = state[itemsKey];
  const index = items.findIndex((itm) => itm.id === item.id);
  const existingItem = items[index];

  if (index === -1 || !existingItem) return state;

  const normalizedQuantity = normalizeQuantity(nextQuantity);
  if (!Number.isFinite(normalizedQuantity)) return state;

  if (normalizedQuantity <= 0) {
    return { [itemsKey]: items.filter((_, i) => i !== index) } as Partial<CartState>;
  }

  const maxQuantity = isSend ? item.userQuantity : item.availableQuantity;

  if (isSend) {
    if (normalizedQuantity > maxQuantity) {
      addToast({
        title: "Max items reached",
        description: "You do not have any more of this item in your inventory",
        color: "danger",
      });
      return state;
    }

    if (normalizedQuantity > existingItem.stockLimit) {
      addToast({
        title: "Overstock limit reached",
        description: `You can only have ${existingItem.stockLimit}x${existingItem.displayName} in your cart`,
        color: "danger",
      });
      return state;
    }
  } else if (normalizedQuantity > maxQuantity) {
    return state;
  }

  if (
    normalizedQuantity === existingItem.selectedQuantity &&
    maxQuantity === existingItem.maxQuantity
  ) {
    return state;
  }

  const updatedItems = [...items];
  updatedItems[index] = {
    ...item,
    maxQuantity,
    selectedQuantity: normalizedQuantity,
  };

  return { [itemsKey]: updatedItems } as Partial<CartState>;
};

export const useCartStore = create<CartState & CartActions>((set) => ({
  selectedSendItems: [],
  selectedReceiveItems: [],
  mobileCartTab: "you-offer",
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
  setItemQuantity: (side, item, quantity) =>
    set((state) => applyQuantityChange(state, side, item, quantity)),
  reduceSendItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedSendItems.find((itm) => itm.id === item.id);
      if (!existingItem) return state;
      return applyQuantityChange(state, "send", item, existingItem.selectedQuantity - 1);
    }),
  reduceReceiveItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedReceiveItems.find((itm) => itm.id === item.id);
      if (!existingItem) return state;
      return applyQuantityChange(state, "receive", item, existingItem.selectedQuantity - 1);
    }),
  increaseSendItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedSendItems.find((itm) => itm.id === item.id);
      if (!existingItem) return state;
      return applyQuantityChange(state, "send", item, existingItem.selectedQuantity + 1);
    }),
  increaseReceiveItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedReceiveItems.find((itm) => itm.id === item.id);
      if (!existingItem) return state;
      return applyQuantityChange(state, "receive", item, existingItem.selectedQuantity + 1);
    }),
  addSendItem: (item) =>
    set((state) => {
      const exists = state.selectedSendItems.some((it) => it.id === item.id);
      if (exists) {
        addToast({
          title: "Item already added",
          description: `${item.displayName} is already in your offer`,
          color: "warning",
        });
        return state;
      }

      const selectable = createSendSelectable(item);
      if (state.selectedSendItems.length >= 4) {
        return { replacementPrompt: { side: "send", newItem: selectable } };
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
          title: "Item already added",
          description: `${item.displayName} is already in your receive list`,
          color: "warning",
        });
        return state;
      }

      const selectable = createReceiveSelectable(item);
      if (state.selectedReceiveItems.length >= 4) {
        return { replacementPrompt: { side: "receive", newItem: selectable } };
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
      if (side === "send") {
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
