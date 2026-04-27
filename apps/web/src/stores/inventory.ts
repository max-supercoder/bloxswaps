import type { InventoryRequestBotResponseDto } from "@bloxswaps/dto";
import type { InventoryItem } from "@web/src/@types/api.responses";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { InventoryViewMode } from "../hooks/inventory/useSendInventorySync";
import { getLocalStorage } from "./storage";

interface InventoryState {
  siteInventory: InventoryItem[];
  userInventory: InventoryItem[];
  sendTradeActiveTab: InventoryViewMode;
  inventoryRequest: InventoryRequestBotResponseDto | null;
}

interface InventoryActions {
  setInventoryRequest: (request: InventoryRequestBotResponseDto | null) => void;
  setSiteInventory: (inventory: InventoryItem[]) => void;
  setUserInventory: (inventory: InventoryItem[]) => void;
  setSendTradeActiveTab: (tab: InventoryViewMode) => void;
  updateItemQuantity: (
    itemDetailsId: string,
    availableQuantity: number,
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
      updateItemQuantity: (itemDetailsId, availableQuantity) =>
        set((state) => ({
          siteInventory: state.siteInventory.map((item) =>
            item.id === itemDetailsId ? { ...item, availableQuantity } : item,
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
