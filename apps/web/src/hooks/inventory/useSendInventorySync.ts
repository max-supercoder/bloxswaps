"use client";
import type {
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import { useProductsStore } from "@web/src/stores/products";
import { useEffect } from "react";

export enum InventoryViewMode {
  USER = 0,
  SITE = 1,
}

interface UseSendInventorySyncProps {
  activeTab: number;
  siteInventory: ItemDetailsQuantityResponseDto[] | undefined | null;
  userInventory: InventoryItemDetailsResponseDto[] | undefined | null;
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
  const setAllSendItems = useProductsStore((state) => state.setAllSendItems);

  useEffect(() => {
    if (activeTab === InventoryViewMode.SITE && siteInventory) {
      setAllSendItems(siteInventory);
    } else if (activeTab === InventoryViewMode.USER && userInventory) {
      setAllSendItems(userInventory);
    }
  }, [activeTab, setAllSendItems, siteInventory, userInventory]);
}
