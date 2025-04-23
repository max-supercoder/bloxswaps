import { useCallback, useEffect, useRef } from 'react';
import { getItems } from '../app/actions';
import { getSession, getTrade, getUserBalance } from '../lib/api';
import { useAuthStore } from '../stores/auth';
import { useInventoryStore } from '../stores/inventory';
import { useProductsStore } from '../stores/products';
import { useTradeStore } from '../stores/trade';
import { renderToast } from '../utils/toast/renderError';
import { useFetchUserInventory } from './useInventory';

interface UseTradePollingProps {
  tradeId: string | null;
  enabled?: boolean;
}

export const useTradePolling = ({ tradeId, enabled = true }: UseTradePollingProps) => {
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const { setUserInventory } = useInventoryStore();
  const { clearSelectedSendItems, clearSelectedReceiveItems, setAllReceiveItems, setAllItems } =
    useProductsStore();
  const { refetch } = useFetchUserInventory();
  const { setActiveTrade, setActiveBot } = useTradeStore();
  const { setUser } = useAuthStore();

  // Function to fetch user inventory
  const fetchUserInventory = useCallback(async () => {
    try {
      const userInventoryResponse = await refetch();
      if (userInventoryResponse.data) {
        setUserInventory(userInventoryResponse.data);
      }
    } catch (error) {
      console.error('Failed to fetch user inventory:', error);
    }
  }, [setUserInventory, refetch]);

  const fetchSiteInventory = useCallback(async () => {
    try {
      const siteInventoryResponse = await getItems();
      setAllItems(siteInventoryResponse);
      setAllReceiveItems(
        siteInventoryResponse
          .filter((item) => item.availableQuantity > 0)
          .filter((item) => item.currentPrices.sellPrice)
      );
    } catch (error) {
      console.error('Failed to fetch site inventory:', error);
    }
  }, [setAllItems, setAllReceiveItems]);

  // Function to update user balance
  const updateUserBalance = useCallback(async () => {
    try {
      // Get the current session to fetch updated user data including balance
      const sessionData = await getSession();
      const userBalance = await getUserBalance();

      if (sessionData?.user) {
        // Update the user in the auth store with the new balance
        setUser({
          id: sessionData.user.id,
          robloxUsername: sessionData.user.robloxUsername,
          robloxDisplayName: sessionData.user.robloxDisplayName,
          robloxUserId: sessionData.user.robloxUserId,
          siteBalance: userBalance,
          roles: sessionData.user.roles,
        });
      }
    } catch (error) {
      console.error('Failed to update user balance:', error);
    }
  }, [setUser]);

  // Function to poll trade status
  const pollTradeStatus = useCallback(async () => {
    if (!tradeId) return;

    try {
      const tradeData = await getTrade(tradeId);

      // Check if trade data exists
      if (!tradeData) {
        console.error('Trade data is null or missing trade property');
        return;
      }

      // If trade is completed
      if (tradeData.status === 'COMPLETED') {
        // Clear selected items
        clearSelectedSendItems();
        clearSelectedReceiveItems();

        // Update user inventory
        await fetchUserInventory();

        // Update user balance
        await updateUserBalance();

        // Update site inventory
        await fetchSiteInventory();

        // Clear active trade
        setActiveTrade(null);
        setActiveBot(null);

        // Show success message
        renderToast('Trade completed', 'Your trade has been completed successfully', 'success');

        // Stop polling
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      }
      // If trade is cancelled
      else if (tradeData.status === 'CANCELLED') {
        // Clear selected items
        clearSelectedSendItems();
        clearSelectedReceiveItems();

        // Update user inventory
        await fetchUserInventory();

        // Update site inventory
        await fetchSiteInventory();

        // Clear active trade
        setActiveTrade(null);
        setActiveBot(null);

        // Show cancelled message
        renderToast('Trade cancelled', 'Your trade has been cancelled', 'info');

        // Stop polling
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      }
    } catch (error) {
      console.error('Failed to poll trade status:', error);
    }
  }, [
    tradeId,
    clearSelectedSendItems,
    clearSelectedReceiveItems,
    fetchUserInventory,
    fetchSiteInventory,
    updateUserBalance,
    setActiveTrade,
    setActiveBot,
  ]);

  // Start polling when tradeId is available and enabled is true
  useEffect(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const pollingInterval = isMobile ? 15000 : 5000; // 15 seconds for mobile, 5 for desktop

    if (tradeId && enabled) {
      // Initial poll
      pollTradeStatus();

      // Set up polling interval
      pollingIntervalRef.current = setInterval(pollTradeStatus, pollingInterval);

      // Cleanup function
      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      };
    }
    // Add window resize listener to potentially update interval if needed,
    // though this simple version only checks on mount.
    // A more complex implementation could dynamically change interval on resize.
  }, [tradeId, enabled, pollTradeStatus]);

  return {
    pollTradeStatus,
  };
};
