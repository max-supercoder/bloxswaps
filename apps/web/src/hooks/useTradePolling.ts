import { TradeStatus } from '@bloxswaps/database';
import { useCallback, useEffect, useRef } from 'react';
import { getItems } from '../app/actions';
import { getSession, getTrade, getUserBalance } from '../lib/api';
import { useAuthStore } from '../stores/auth';
import { useInventoryStore } from '../stores/inventory';
import { useProductsStore } from '../stores/products';
import { useTradeStore } from '../stores/trade';
import { renderToast } from '../utils/toast/renderError';
import { useFetchUserInventory } from './useInventory';

// Helper type for cleaner toast messages
type ToastType = 'success' | 'info' | 'error' | 'warning';

export const useTradePolling = () => {
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const { setUserInventory } = useInventoryStore();
  const { clearSelectedSendItems, clearSelectedReceiveItems, setAllReceiveItems, setAllItems } =
    useProductsStore();
  const { refetch: refetchUserInventory } = useFetchUserInventory(); // Renamed for clarity
  const { activeTrade, setActiveTrade, setActiveBot } = useTradeStore();
  const { setUser } = useAuthStore();

  // Function to stop polling - memoized
  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
      // console.log('Trade polling stopped.'); // Uncomment for debugging
    }
  }, []); // No dependencies

  // Combined function to fetch and update inventories - memoized
  const updateInventories = useCallback(async () => {
    try {
      // Fetch user inventory first
      const userInventoryPromise = refetchUserInventory();
      // Fetch site inventory concurrently
      const siteInventoryPromise = getItems();

      const [userInventoryResponse, siteInventoryResponse] = await Promise.all([
        userInventoryPromise,
        siteInventoryPromise,
      ]);

      if (userInventoryResponse.data) {
        setUserInventory(userInventoryResponse.data);
      } else {
        console.warn('No data received from user inventory refetch.');
      }

      setAllItems(siteInventoryResponse);
      // Optimization: Filter only once
      setAllReceiveItems(
        siteInventoryResponse.filter(
          (item) => item.availableQuantity > 0 && item.currentPrices.sellPrice
        )
      );
    } catch (error) {
      console.error('Failed to update inventories:', error);
      // Optionally: renderToast('Update Error', 'Failed to update inventories.', 'error');
    }
  }, [refetchUserInventory, setUserInventory, setAllItems, setAllReceiveItems]);

  // Function to update user balance - memoized
  const updateUserBalance = useCallback(async () => {
    try {
      // Parallel fetch
      const [sessionData, userBalance] = await Promise.all([getSession(), getUserBalance()]);

      if (sessionData?.user && userBalance !== undefined) {
        // Check userBalance existence
        setUser({
          ...sessionData.user, // Spread existing user data
          siteBalance: userBalance, // Update balance
        });
      } else {
        console.warn('Failed to update balance: Missing session data or user balance.');
      }
    } catch (error) {
      console.error('Failed to update user balance:', error);
      // Optionally: renderToast('Update Error', 'Failed to update user balance.', 'error');
    }
  }, [setUser]);

  // Function to handle final trade states (Completed, Cancelled) - memoized
  const handleTradeEnd = useCallback(
    async (message: string, details: string, type: ToastType) => {
      // console.log(`Handling trade end: ${message}`); // Uncomment for debugging
      stopPolling();
      renderToast(message, details, type);

      // Clear selections - potential state updates
      clearSelectedSendItems();
      clearSelectedReceiveItems();

      // Clear active trade state - potential state updates
      setActiveTrade(null);
      setActiveBot(null);

      // Update inventories and balance concurrently
      const updatePromises = [updateInventories()];
      // Only update balance on successful completion
      if (type === 'success') {
        updatePromises.push(updateUserBalance());
      }

      try {
        await Promise.all(updatePromises);
        // console.log('Inventories and balance updated after trade end.'); // Uncomment for debugging
      } catch (error) {
        console.error('Error during post-trade updates:', error);
        renderToast('Update Error', 'Failed to update inventory or balance after trade.', 'error');
      }
    },
    [
      stopPolling,
      clearSelectedSendItems,
      clearSelectedReceiveItems,
      setActiveTrade,
      setActiveBot,
      updateInventories,
      updateUserBalance, // Ensure this dependency is included
    ]
  );

  // Function to poll trade status - memoized
  const pollTradeStatus = useCallback(async () => {
    if (!activeTrade) {
      stopPolling(); // Stop polling if no active trade
      return;
    }
    // console.log(`Polling trade status for ID: ${tradeId}`); // Uncomment for debugging

    try {
      const tradeData = await getTrade(activeTrade.trade.id);

      if (!tradeData) {
        console.error(`Trade data not found for tradeId: ${activeTrade.trade.id}.`);
        // stopPolling(); // Decide if polling should stop if trade vanishes
        return;
      }

      // console.log(`Trade status: ${tradeData.status}`); // Uncomment for debugging

      switch (tradeData.status) {
        case TradeStatus.COMPLETED:
        case TradeStatus.CANCELLED:
          await handleTradeEnd(
            tradeData.status === TradeStatus.COMPLETED
              ? 'Trade completed'
              : `Trade ${tradeData.status.toLowerCase()}`,
            `Your trade has ${
              tradeData.status === TradeStatus.COMPLETED ? 'completed successfully' : 'ended'
            }.`,
            tradeData.status === TradeStatus.COMPLETED ? 'success' : 'info'
          );
          break;
        // Intentionally omit IN_PROGRESS/PENDING etc - they mean continue polling
        default:
          // Optional: Log unexpected statuses without stopping polling unless desired
          console.warn(
            `Unhandled trade status encountered during polling: ${tradeData.status} for trade ${activeTrade.trade.id}`
          );
          break;
      }
    } catch (error) {
      console.error(`Failed to poll trade status for ${activeTrade.trade.id}:`, error);
      // Optional: renderToast('Polling Error', 'Could not check trade status.', 'error');
      // Consider stopping polling on error
      // stopPolling();
    }
  }, [activeTrade, handleTradeEnd, stopPolling]); // Depends on activeTrade state and memoized callbacks

  // Effect to manage polling lifecycle
  useEffect(() => {
    // Determine interval based on device type (consider doing this outside useEffect if static)
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const pollingInterval = isMobile ? 15000 : 5000;

    if (activeTrade) {
      // console.log(`Starting trade polling for ID: ${tradeId} with interval: ${pollingInterval}ms`); // Debugging
      // Initial poll check immediately
      pollTradeStatus();

      // Set up interval polling
      pollingIntervalRef.current = setInterval(pollTradeStatus, pollingInterval);

      // Cleanup function: stops polling when component unmounts or dependencies change
      return () => {
        // console.log(`Cleaning up polling for trade ID: ${tradeId}`); // Debugging
        stopPolling();
      };
    } else {
      // Explicitly stop polling if tradeId becomes null or enabled becomes false
      stopPolling();
    }

    // Dependencies: effect reruns if these change
  }, [activeTrade, pollTradeStatus, stopPolling]); // Effect depends on activeTrade and memoized functions

  // Define the startPolling function using useCallback
  const startPolling = useCallback(() => {
    // Check if there is an active trade before polling
    if (activeTrade) {
      pollTradeStatus();
    } else {
      // Optionally handle the case where startPolling is called without an active trade
      console.log('startPolling called but no active trade exists.');
    }
  }, [activeTrade, pollTradeStatus]); // Dependencies include activeTrade and the memoized poll function

  return {
    startPolling, // Return the memoized startPolling
    stopPolling, // Return the memoized stopPolling
  };
};
