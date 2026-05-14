import { TradeRole } from "@bloxswaps/database";
import type {
  ItemDetailsQuantityResponseDto,
  ItemQuantityMessageDto,
} from "@bloxswaps/dto";
import type { Messages } from "@web/src/@types/i18n";
import { ITEM_QUANTITY_UPDATE } from "@web/src/hooks/inventory/useItemQuantityUpdates";
import { dispatchLocalizedToast } from "@web/src/lib/toast-events";
import { useTradeStore } from "@web/src/stores/trade";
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

// Both sides use the same site DTO — caps come from userAvailableQuantity
// (deposit) and appAvailableQuantity (withdraw). userQuantity is set only
// when the item was added from the user's inventory snapshot (My Skins),
// driving the MAX_ITEMS guard against sending more than they own.
export interface SelectableSendItem extends ItemDetailsQuantityResponseDto {
  userQuantity?: number;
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
// only need `id` plus optional cap fields.
type CartItemInput = {
  id: string;
  userQuantity?: number;
} & Partial<ItemDetailsQuantityResponseDto>;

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
  addSendItem: (
    item: ItemDetailsQuantityResponseDto & { userQuantity?: number },
  ) => void;
  addReceiveItem: (item: ItemDetailsQuantityResponseDto) => void;
  setMobileCartTab: (tab: MobileCartTab) => void;
  closeReplacementPrompt: () => void;
  replaceItem: (targetItemId: string) => void;
}

const createSendSelectable = (
  item: ItemDetailsQuantityResponseDto & { userQuantity?: number },
): SelectableSendItem => ({
  ...item,
  // Cap the +/- input at the tighter of "what the user owns" and
  // "what the site will accept". userQuantity is only set when sourced
  // from the inventory snapshot.
  maxQuantity:
    item.userQuantity !== undefined
      ? Math.min(item.userQuantity, item.userAvailableQuantity)
      : item.userAvailableQuantity,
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

  // Stock-limit check first — when the site's deposit headroom is hit, that's
  // the binding constraint regardless of how many the user owns.
  const availableQuantity =
    item.userAvailableQuantity ?? existingItem.userAvailableQuantity;
  if (normalizedQuantity > availableQuantity) {
    dispatchCartToast("OVERSTOCK_LIMIT", "danger", {
      availableQuantity,
      displayName: existingItem.displayName,
    });
    return state;
  }

  // Ownership check — only enforceable when we know the user's owned count
  // (My Skins flow). All Skins additions skip this; backend re-validates.
  const ownedQuantity = item.userQuantity ?? existingItem.userQuantity;
  if (ownedQuantity !== undefined && normalizedQuantity > ownedQuantity) {
    dispatchCartToast("MAX_ITEMS", "danger");
    return state;
  }

  const maxQuantity =
    ownedQuantity !== undefined
      ? Math.min(ownedQuantity, availableQuantity)
      : availableQuantity;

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
  // The user's own APP reservation just dropped the count for this item — leave
  // their cart alone; useActiveTradeQuery rebuilds it from the trade items.
  const activeTrade = useTradeStore.getState().activeTrade;
  const isOwnReservation = activeTrade?.botTrades.some((bt) =>
    bt.items.some(
      (it) =>
        it.itemDetailsId === itemDetailsId && it.tradeRole === TradeRole.APP,
    ),
  );
  if (isOwnReservation) return;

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
