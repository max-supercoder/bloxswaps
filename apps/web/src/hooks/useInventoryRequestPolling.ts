import { useCallback, useRef } from 'react';
import { getInventoryRequestById } from '../lib/api';
import { useInventoryStore } from '../stores/inventory';
import { renderToast } from '../utils/toast/renderError';
import { useFetchUserInventory } from './useInventory';
import { InventoryViewMode } from './useSendInventorySync';

export const useInventoryRequestPolling = () => {
  const { inventoryRequest, setSendTradeActiveTab, setUserInventory, setInventoryRequest } =
    useInventoryStore();
  const { refetch } = useFetchUserInventory();

  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const startPolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    pollingIntervalRef.current = setInterval(pollInventoryRequest, 5000);
  };

  const stopPolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  };

  const pollInventoryRequest = useCallback(async () => {
    if (!inventoryRequest) return;

    try {
      const response = await getInventoryRequestById(inventoryRequest.inventoryRequest.id);

      if (response.completedAt) {
        stopPolling();
        renderToast(
          'Inventory request completed',
          'Your inventory request has been completed',
          'success'
        );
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

  return { startPolling, stopPolling };
};
