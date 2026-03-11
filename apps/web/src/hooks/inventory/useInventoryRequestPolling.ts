import { addToast } from "@heroui/react";
import { useCallback, useEffect, useRef } from "react";
import { apiService } from "../../lib/api";
import { useInventoryStore } from "../../stores/inventory";
import { useFetchUserInventory } from "./useInventory";
import { InventoryViewMode } from "./useSendInventorySync";

export const useInventoryRequestPolling = () => {
  const store = useInventoryStore();
  const { fetchUserInventory } = useFetchUserInventory();
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const latestDependencies = useRef({ ...store, fetchUserInventory });
  latestDependencies.current = { ...store, fetchUserInventory };

  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  }, []);

  const startPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      return;
    }
    stopPolling();

    const poll = async () => {
      const {
        inventoryRequest,
        setSendTradeActiveTab,
        setUserInventory,
        setInventoryRequest,
      } = latestDependencies.current;

      if (!inventoryRequest?.inventoryRequest.id) {
        stopPolling();
        return;
      }

      try {
        const response = await apiService.inventory.getRequestById(
          inventoryRequest.inventoryRequest.id,
        );

        if (response.completedAt) {
          stopPolling();

          // Clear the request from the store first. This allows UI components
          // to react accordingly, such as closing the inventory request modal.
          setInventoryRequest(null);

          addToast({
            title: "Inventory request completed",
            description: "Your inventory has been updated",
            color: "success",
          });
          setSendTradeActiveTab(InventoryViewMode.USER);
          const userInventoryResponseData =
            await latestDependencies.current.fetchUserInventory();
          if (userInventoryResponseData.data) {
            setUserInventory(userInventoryResponseData.data);
          }
        }
      } catch (error) {
        console.error("Failed to poll inventory request:", error);
      }
    };

    pollingIntervalRef.current = setInterval(poll, 15000);
  }, [stopPolling]);

  useEffect(() => {
    return stopPolling;
  }, [stopPolling]);

  return { startPolling, stopPolling };
};
