import type {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import type { ItemQuantityUpdate } from "@web/src/hooks/inventory/useItemQuantityUpdates";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { InventoryViewMode } from "../hooks/inventory/useSendInventorySync";
import { getLocalStorage } from "./storage";

interface InventoryState {
  siteInventory: ItemDetailsQuantityResponseDto[];
  userInventory: InventoryItemDetailsResponseDto[];
  sendTradeActiveTab: InventoryViewMode;
  inventoryRequest: InventoryRequestBotResponseDto | null;
}

interface InventoryActions {
  setInventoryRequest: (request: InventoryRequestBotResponseDto | null) => void;
  setSiteInventory: (inventory: ItemDetailsQuantityResponseDto[]) => void;
  setUserInventory: (inventory: InventoryItemDetailsResponseDto[]) => void;
  setSendTradeActiveTab: (tab: InventoryViewMode) => void;
  updateItemQuantity: (
    itemDetailsId: string,
    quantities: ItemQuantityUpdate,
  ) => void;
  resetUserState: () => void;
}

export const useInventoryStore = create<InventoryState & InventoryActions>()(
  persist(
    (set) => ({
      siteInventory: [],
      userInventory: [],
      sendTradeActiveTab: InventoryViewMode.SITE,
      inventoryRequest: null,

      setInventoryRequest: (request) => set({ inventoryRequest: request }),
      setSiteInventory: (inventory) => set({ siteInventory: inventory }),
      setUserInventory: (inventory) => set({ userInventory: inventory }),
      setSendTradeActiveTab: (tab) => set({ sendTradeActiveTab: tab }),
      updateItemQuantity: (itemDetailsId, quantities) =>
        set((state) => ({
          siteInventory: state.siteInventory.map((item) =>
            item.id === itemDetailsId ? { ...item, ...quantities } : item,
          ),
        })),
      resetUserState: () =>
        set({
          userInventory: [],
          sendTradeActiveTab: InventoryViewMode.SITE,
          inventoryRequest: null,
        }),
    }),
    {
      name: "inventory",
      storage: createJSONStorage(getLocalStorage),
      partialize: (state) => ({ sendTradeActiveTab: state.sendTradeActiveTab }),
    },
  ),
);
