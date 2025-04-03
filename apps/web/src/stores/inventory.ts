import { InventoryItem } from '@web/src/@types/api.responses';
import { create } from 'zustand';

interface InventoryStore {
  siteInventory: InventoryItem[];
  userInventory: InventoryItem[];
  setSiteInventory: (inventory: InventoryItem[]) => void;
  setUserInventory: (inventory: InventoryItem[]) => void;
}

export const useInventoryStore = create<InventoryStore>((set) => ({
  siteInventory: [],
  userInventory: [],
  setSiteInventory: (inventory: InventoryItem[]) => set({ siteInventory: inventory }),
  setUserInventory: (inventory: InventoryItem[]) => set({ userInventory: inventory }),
}));
