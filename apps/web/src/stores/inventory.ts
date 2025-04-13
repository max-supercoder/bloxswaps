import { InventoryItem } from '@web/src/@types/api.responses';
import { create } from 'zustand';
import { InventoryViewMode } from '../hooks/useSendInventorySync';

interface InventoryStore {
  siteInventory: InventoryItem[];
  userInventory: InventoryItem[];
  setSiteInventory: (inventory: InventoryItem[]) => void;
  setUserInventory: (inventory: InventoryItem[]) => void;
  sendTradeActiveTab: InventoryViewMode;
  setSendTradeActiveTab: (tab: InventoryViewMode) => void;
}

export const useInventoryStore = create<InventoryStore>((set) => ({
  siteInventory: [],
  userInventory: [],
  sendTradeActiveTab: InventoryViewMode.SITE,
  setSiteInventory: (inventory: InventoryItem[]) => set({ siteInventory: inventory }),
  setUserInventory: (inventory: InventoryItem[]) => set({ userInventory: inventory }),
  setSendTradeActiveTab: (tab: InventoryViewMode) => set({ sendTradeActiveTab: tab }),
}));
