import { addToast } from '@heroui/react';
import { useCallback, useRef } from 'react';
import { getInventoryRequestById } from '../lib/api';
import { useInventoryStore } from '../stores/inventory';
import { useFetchUserInventory } from './useInventory';
import { InventoryViewMode } from './useSendInventorySync';

export const useInventoryRequestPolling = () => {
  const { inventoryRequest, setSendTradeActiveTab, setUserInventory, setInventoryRequest } =
    useInventoryStore();
  const { refetch } = useFetchUserInventory();

  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const pollInventoryRequest = useCallback(async () => {
    if (!inventoryRequest) return;

    try {
      const response = await getInventoryRequestById(inventoryRequest.inventoryRequest.id);

      if (response.completedAt) {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }

        addToast({
          title: 'Inventory request completed',
          description: 'Your inventory request has been completed',
          color: 'success',
        });
        setSendTradeActiveTab(InventoryViewMode.USER);
        setInventoryRequest(null);
        const userInventoryResponseData = await refetch();
        if (userInventoryResponseData.data) {
          setUserInventory(userInventoryResponseData.data);
        }
      }
    } catch (error) {
      console.error('Failed to poll inventory request:', error);
    }
  }, [inventoryRequest, setSendTradeActiveTab, refetch, setUserInventory, setInventoryRequest]);

  const startPolling = useCallback(() => {
    stopPolling();
    pollingIntervalRef.current = setInterval(pollInventoryRequest, 15000);
  }, [pollInventoryRequest]);

  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  }, []);

  return { startPolling, stopPolling };
};
