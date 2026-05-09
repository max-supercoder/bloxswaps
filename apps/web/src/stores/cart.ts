import type {
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
  ItemQuantityMessageDto,
} from "@bloxswaps/dto";
import type { Messages } from "@web/src/@types/i18n";
import { ITEM_QUANTITY_UPDATE } from "@web/src/hooks/inventory/useItemQuantityUpdates";
import { dispatchLocalizedToast } from "@web/src/lib/toast-events";
import { create } from "zustand";

type CartToastMessages = Messages["PAGES"]["TRADE"]["CART_TOASTS"];
type CartToastKey = keyof CartToastMessages;

function dispatchCartToast(
  key: CartToastKey,
  color: "danger" | "warning" | "success",
  values?: Record<string, string | number>,
) {
  dispatchLocalizedToast({
    titleKey: `PAGES.TRADE.CART_TOASTS.${key}.TITLE`,
    descriptionKey: `PAGES.TRADE.CART_TOASTS.${key}.DESCRIPTION`,
    values,
    color,
  });
}

export interface SelectableSendItem extends InventoryItemDetailsResponseDto {
  maxQuantity: number;
  selectedQuantity: number;
}

export interface SelectableReceiveItem extends ItemDetailsQuantityResponseDto {
  maxQuantity: number;
  selectedQuantity: number;
}

export type SelectableItem = SelectableSendItem | SelectableReceiveItem;

export type MobileCartTab = "you-offer" | "you-receive";

type CartSide = "send" | "receive";

type CartReplacementPrompt =
  | { side: "send"; newItem: SelectableSendItem }
  | { side: "receive"; newItem: SelectableReceiveItem };

interface CartState {
  selectedSendItems: SelectableSendItem[];
  selectedReceiveItems: SelectableReceiveItem[];
  mobileCartTab: MobileCartTab;
  replacementPrompt: CartReplacementPrompt | null;
}

// Wider input type — cart's identity-only operations (remove, find, set qty)
// only need `id` plus optional fields used to compute clamps. Concrete adds
// (addSendItem / addReceiveItem) require the strict per-side DTO.
type CartItemInput = { id: string } & Partial<
  InventoryItemDetailsResponseDto & ItemDetailsQuantityResponseDto
>;

interface CartActions {
  setSelectedSendItems: (items: SelectableSendItem[]) => void;
  setSelectedReceiveItems: (items: SelectableReceiveItem[]) => void;
  removeItemFromSelectedSendItems: (item: CartItemInput) => void;
  removeItemFromSelectedReceiveItems: (item: CartItemInput) => void;
  clearSelectedSendItems: () => void;
  clearSelectedReceiveItems: () => void;
  setItemQuantity: (
    side: CartSide,
    item: CartItemInput,
    quantity: number,
  ) => void;
  reduceSendItemQuantity: (item: CartItemInput) => void;
  reduceReceiveItemQuantity: (item: CartItemInput) => void;
  increaseReceiveItemQuantity: (item: CartItemInput) => void;
  increaseSendItemQuantity: (item: CartItemInput) => void;
  addSendItem: (item: InventoryItemDetailsResponseDto) => void;
  addReceiveItem: (item: ItemDetailsQuantityResponseDto) => void;
  setMobileCartTab: (tab: MobileCartTab) => void;
  closeReplacementPrompt: () => void;
  replaceItem: (targetItemId: string) => void;
}

const createSendSelectable = (
  item: InventoryItemDetailsResponseDto,
): SelectableSendItem => ({
  ...item,
  maxQuantity: item.userQuantity,
  selectedQuantity: 1,
});

const createReceiveSelectable = (
  item: ItemDetailsQuantityResponseDto,
): SelectableReceiveItem => ({
  ...item,
  maxQuantity: item.appAvailableQuantity,
  selectedQuantity: 1,
});

const normalizeQuantity = (quantity: number) => {
  if (!Number.isFinite(quantity)) return NaN;
  return Math.floor(quantity);
};

function applySendQuantityChange(
  state: CartState,
  item: CartItemInput,
  nextQuantity: number,
): CartState | Partial<CartState> {
  const items = state.selectedSendItems;
  const index = items.findIndex((itm) => itm.id === item.id);
  const existingItem = items[index];

  if (index === -1 || !existingItem) return state;

  const normalizedQuantity = normalizeQuantity(nextQuantity);
  if (!Number.isFinite(normalizedQuantity)) return state;

  if (normalizedQuantity <= 0) {
    return { selectedSendItems: items.filter((_, i) => i !== index) };
  }

  const maxQuantity = item.userQuantity ?? existingItem.userQuantity;

  if (normalizedQuantity > maxQuantity) {
    dispatchCartToast("MAX_ITEMS", "danger");
    return state;
  }

  if (normalizedQuantity > existingItem.stockLimit) {
    dispatchCartToast("OVERSTOCK_LIMIT", "danger", {
      stockLimit: existingItem.stockLimit,
      displayName: existingItem.displayName,
    });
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
    ...existingItem,
    maxQuantity,
    selectedQuantity: normalizedQuantity,
  };

  return { selectedSendItems: updatedItems };
}

function applyReceiveQuantityChange(
  state: CartState,
  item: CartItemInput,
  nextQuantity: number,
): CartState | Partial<CartState> {
  const items = state.selectedReceiveItems;
  const index = items.findIndex((itm) => itm.id === item.id);
  const existingItem = items[index];

  if (index === -1 || !existingItem) return state;

  const normalizedQuantity = normalizeQuantity(nextQuantity);
  if (!Number.isFinite(normalizedQuantity)) return state;

  if (normalizedQuantity <= 0) {
    return { selectedReceiveItems: items.filter((_, i) => i !== index) };
  }

  const maxQuantity =
    item.appAvailableQuantity ?? existingItem.appAvailableQuantity;

  if (normalizedQuantity > maxQuantity) return state;

  if (
    normalizedQuantity === existingItem.selectedQuantity &&
    maxQuantity === existingItem.maxQuantity
  ) {
    return state;
  }

  const updatedItems = [...items];
  updatedItems[index] = {
    ...existingItem,
    maxQuantity,
    selectedQuantity: normalizedQuantity,
  };

  return { selectedReceiveItems: updatedItems };
}

export const useCartStore = create<CartState & CartActions>((set) => ({
  selectedSendItems: [],
  selectedReceiveItems: [],
  mobileCartTab: "you-offer",
  replacementPrompt: null,
  setSelectedSendItems: (items) => set(() => ({ selectedSendItems: items })),
  setSelectedReceiveItems: (items) =>
    set(() => ({ selectedReceiveItems: items })),
  removeItemFromSelectedSendItems: (item) =>
    set((state) => ({
      selectedSendItems: state.selectedSendItems.filter(
        (it) => it.id !== item.id,
      ),
    })),
  removeItemFromSelectedReceiveItems: (item) =>
    set((state) => ({
      selectedReceiveItems: state.selectedReceiveItems.filter(
        (it) => it.id !== item.id,
      ),
    })),
  clearSelectedSendItems: () => set(() => ({ selectedSendItems: [] })),
  clearSelectedReceiveItems: () => set(() => ({ selectedReceiveItems: [] })),
  setItemQuantity: (side, item, quantity) =>
    set((state) =>
      side === "send"
        ? applySendQuantityChange(state, item, quantity)
        : applyReceiveQuantityChange(state, item, quantity),
    ),
  reduceSendItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedSendItems.find(
        (itm) => itm.id === item.id,
      );
      if (!existingItem) return state;
      return applySendQuantityChange(
        state,
        item,
        existingItem.selectedQuantity - 1,
      );
    }),
  reduceReceiveItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedReceiveItems.find(
        (itm) => itm.id === item.id,
      );
      if (!existingItem) return state;
      return applyReceiveQuantityChange(
        state,
        item,
        existingItem.selectedQuantity - 1,
      );
    }),
  increaseSendItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedSendItems.find(
        (itm) => itm.id === item.id,
      );
      if (!existingItem) return state;
      return applySendQuantityChange(
        state,
        item,
        existingItem.selectedQuantity + 1,
      );
    }),
  increaseReceiveItemQuantity: (item) =>
    set((state) => {
      const existingItem = state.selectedReceiveItems.find(
        (itm) => itm.id === item.id,
      );
      if (!existingItem) return state;
      return applyReceiveQuantityChange(
        state,
        item,
        existingItem.selectedQuantity + 1,
      );
    }),
  addSendItem: (item) =>
    set((state) => {
      const exists = state.selectedSendItems.some((it) => it.id === item.id);
      if (exists) {
        dispatchCartToast("ALREADY_IN_OFFER", "warning", {
          displayName: item.displayName,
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
        dispatchCartToast("ALREADY_IN_RECEIVE", "warning", {
          displayName: item.displayName,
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
      if (!prompt) return state;

      if (prompt.side === "send") {
        const index = state.selectedSendItems.findIndex(
          (item) => item.id === targetItemId,
        );
        if (index === -1) return { replacementPrompt: null };
        const updated = [...state.selectedSendItems];
        updated[index] = prompt.newItem;
        return { selectedSendItems: updated, replacementPrompt: null };
      }

      const index = state.selectedReceiveItems.findIndex(
        (item) => item.id === targetItemId,
      );
      if (index === -1) return { replacementPrompt: null };
      const updated = [...state.selectedReceiveItems];
      updated[index] = prompt.newItem;
      return { selectedReceiveItems: updated, replacementPrompt: null };
    }),
}));

function clampReceiveItemQuantity(
  itemDetailsId: string,
  appAvailableQuantity: number,
) {
  useCartStore.setState((state) => {
    const existing = state.selectedReceiveItems.find(
      (item) => item.id === itemDetailsId,
    );
    if (!existing) return state;

    if (appAvailableQuantity <= 0) {
      dispatchCartToast("REMOVED_OUT_OF_STOCK", "danger", {
        displayName: existing.displayName,
      });
      return {
        selectedReceiveItems: state.selectedReceiveItems.filter(
          (item) => item.id !== itemDetailsId,
        ),
      };
    }

    if (existing.selectedQuantity > appAvailableQuantity) {
      dispatchCartToast("QUANTITY_ADJUSTED", "warning", {
        displayName: existing.displayName,
        availableQuantity: appAvailableQuantity,
      });
      return {
        selectedReceiveItems: state.selectedReceiveItems.map((item) =>
          item.id === itemDetailsId
            ? {
                ...item,
                maxQuantity: appAvailableQuantity,
                selectedQuantity: appAvailableQuantity,
              }
            : item,
        ),
      };
    }

    if (existing.maxQuantity !== appAvailableQuantity) {
      return {
        selectedReceiveItems: state.selectedReceiveItems.map((item) =>
          item.id === itemDetailsId
            ? { ...item, maxQuantity: appAvailableQuantity }
            : item,
        ),
      };
    }

    return state;
  });
}

if (typeof window !== "undefined") {
  window.addEventListener(ITEM_QUANTITY_UPDATE, (e) => {
    const { itemDetailsId, appAvailableQuantity } = (
      e as CustomEvent<ItemQuantityMessageDto>
    ).detail;
    clampReceiveItemQuantity(itemDetailsId, appAvailableQuantity);
  });
}
