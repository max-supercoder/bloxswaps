import { InventoryRequestBotResponseDto } from '@bloxswaps/dto';
import { InventoryItem } from '@web/src/@types/api.responses';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { InventoryViewMode } from '../hooks/useSendInventorySync';

interface InventoryStore {
  siteInventory: InventoryItem[];
  userInventory: InventoryItem[];
  sendTradeActiveTab: InventoryViewMode;
  inventoryRequest: InventoryRequestBotResponseDto | null;
  setInventoryRequest: (request: InventoryRequestBotResponseDto | null) => void;
  setSiteInventory: (inventory: InventoryItem[]) => void;
  setUserInventory: (inventory: InventoryItem[]) => void;
  setSendTradeActiveTab: (tab: InventoryViewMode) => void;
  resetUserState: () => void;
}

export const useInventoryStore = create<InventoryStore>()(
  persist(
    (set) => ({
      siteInventory: [],
      userInventory: [],
      sendTradeActiveTab: InventoryViewMode.SITE,
      inventoryRequest: null,
      setInventoryRequest: (request: InventoryRequestBotResponseDto | null) =>
        set({ inventoryRequest: request }),
      setSiteInventory: (inventory: InventoryItem[]) => set({ siteInventory: inventory }),
      setUserInventory: (inventory: InventoryItem[]) => set({ userInventory: inventory }),
      setSendTradeActiveTab: (tab: InventoryViewMode) => set({ sendTradeActiveTab: tab }),
      // reset user settings and inventory for when the user logs out
      resetUserState: () =>
        set({
          userInventory: [],
          sendTradeActiveTab: InventoryViewMode.SITE,
        }),
    }),
    {
      name: 'inventory',
    }
  )
);
