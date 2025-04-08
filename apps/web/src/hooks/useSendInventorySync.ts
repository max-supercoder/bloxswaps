import { InventoryItem } from '@web/src/@types/api.responses';
import { useProductsStore } from '@web/src/stores/products';
import { useEffect } from 'react';

export enum InventoryViewMode {
  USER = 0,
  SITE = 1,
}

interface UseSendInventorySyncProps {
  activeTab: number; // Assuming ViewMode enum maps to numbers
  siteInventory: InventoryItem[] | undefined | null;
  userInventory: InventoryItem[] | undefined | null;
}

/**
 * Hook to synchronize the `allSendItems` in the product store based on the
 * active inventory tab (User vs Site).
 */
export function useSendInventorySync({
  activeTab,
  siteInventory,
  userInventory,
}: UseSendInventorySyncProps): void {
  // Get only the necessary setter from the store
  const setAllSendItems = useProductsStore((state) => state.setAllSendItems);

  useEffect(() => {
    // Update send items based on the active tab and available inventories
    if (activeTab === InventoryViewMode.SITE && siteInventory) {
      setAllSendItems(siteInventory);
    } else if (activeTab === InventoryViewMode.USER && userInventory) {
      setAllSendItems(userInventory);
    }
    // Only include dependencies directly used in this effect's logic
  }, [activeTab, setAllSendItems, siteInventory, userInventory]);

  // This hook performs an effect and doesn't return anything.
}
