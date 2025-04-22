import { useCallback, useEffect, useRef, useState } from 'react';
import { getInventoryRequestById } from '../lib/api';
import { useInventoryStore } from '../stores/inventory';
import { renderToast } from '../utils/toast/renderError';
import { useFetchUserInventory } from './useInventory';
import { InventoryViewMode } from './useSendInventorySync';

export const useInventoryRequestPolling = () => {
  const { inventoryRequest, setSendTradeActiveTab, setUserInventory, setInventoryRequest } =
    useInventoryStore();
  const { refetch } = useFetchUserInventory();
  const [isPolling, setIsPolling] = useState(false);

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

  useEffect(() => {
    if (inventoryRequest && isPolling) {
      pollInventoryRequest();
      pollingIntervalRef.current = setInterval(pollInventoryRequest, 5000);

      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      };
    }
  }, [inventoryRequest, isPolling, pollInventoryRequest]);

  const startPolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      setIsPolling(true);
      pollingIntervalRef.current = null;
    }
    pollingIntervalRef.current = setInterval(pollInventoryRequest, 5000);
  };

  const stopPolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      setIsPolling(false);
      pollingIntervalRef.current = null;
    }
  };

  return { startPolling, stopPolling };
};
