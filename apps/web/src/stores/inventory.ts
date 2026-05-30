import type {
  InventoryItemDetailsResponseDto,
  InventoryRequestBotResponseDto,
  InventoryRequestResponseDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import { toast } from "@heroui/react";
import { apiService } from "@web/src/lib/api";
import type { ItemQuantityUpdate } from "@web/src/stores/products";
import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  subscribeWithSelector,
} from "zustand/middleware";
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
  applyRequestCompletion: (
    payload: InventoryRequestResponseDto,
    requestId: string,
  ) => Promise<void>;
}

export const useInventoryStore = create<InventoryState & InventoryActions>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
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
        applyRequestCompletion: async (payload, requestId) => {
          if (!payload.completedAt) return;

          // Re-check the store: if another in-flight message already cleared
          // the request, bail out to avoid double toast + double refetch.
          const currentRequestId =
            get().inventoryRequest?.inventoryRequest.id ?? null;
          if (currentRequestId !== requestId) return;

          // Clear the request first so UI (e.g. the request modal) can react.
          set({ inventoryRequest: null });
          toast.success("Inventory request completed", {
            description: "Your inventory has been updated",
          });
          set({ sendTradeActiveTab: InventoryViewMode.USER });

          try {
            set({ userInventory: await apiService.inventory.get() });
          } catch (error) {
            console.error("Failed to refetch user inventory:", error);
          }
        },
      }),
      {
        name: "inventory",
        storage: createJSONStorage(getLocalStorage),
        partialize: (state) => ({
          sendTradeActiveTab: state.sendTradeActiveTab,
        }),
      },
    ),
  ),
);
