import { useCallback, useEffect, useRef } from 'react';
import { getItems } from '../app/actions';
import { getSession, getTrade, getUserBalance, getUserInventory } from '../lib/api';
import { useAuthStore } from '../stores/auth';
import { useInventoryStore } from '../stores/inventory';
import { useProductsStore } from '../stores/products';
import { useTradeStore } from '../stores/trade';
import { renderToast } from '../utils/toast/renderError';

interface UseTradePollingProps {
  tradeId: string | null;
  enabled?: boolean;
}

export const useTradePolling = ({ tradeId, enabled = true }: UseTradePollingProps) => {
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const { setUserInventory } = useInventoryStore();
  const {
    clearSelectedSendItems,
    clearSelectedReceiveItems,
    allItems,
    setAllReceiveItems,
    setAllItems,
  } = useProductsStore();
  const { setActiveTrade, setActiveBot, parseTradeItems } = useTradeStore();
  const { setUser } = useAuthStore();

  // Function to fetch user inventory
  const fetchUserInventory = useCallback(async () => {
    try {
      const userInventoryResponse = await getUserInventory();
      const userInventory = userInventoryResponse
        .map((item) => {
          const itemData = allItems.find((i) => i.id === item.itemDetails.id);
          if (!itemData) return null;
          return {
            ...item,
            ...itemData,
          };
        })
        .filter((item) => item !== null);
      setUserInventory(userInventory);
    } catch (error) {
      console.error('Failed to fetch user inventory:', error);
    }
  }, [setUserInventory, allItems]);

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
      if (!tradeData || !tradeData.trade) {
        console.error('Trade data is null or missing trade property');
        return;
      }

      // If trade is completed
      if (tradeData.trade.status === 'COMPLETED') {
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
      else if (tradeData.trade.status === 'CANCELLED') {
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
      // If trade is still in progress, update the active trade
      else {
        const parsedItems = parseTradeItems(tradeData);
        setActiveTrade({
          ...tradeData.trade,
          items: parsedItems,
          trade: tradeData.trade,
          bot: tradeData.bot,
        });
        setActiveBot(tradeData.bot);
      }
    } catch (error) {
      console.error('Failed to poll trade status:', error);
    }
  }, [
    tradeId,
    clearSelectedSendItems,
    clearSelectedReceiveItems,
    fetchUserInventory,
    updateUserBalance,
    setActiveTrade,
    setActiveBot,
    parseTradeItems,
  ]);

  // Start polling when tradeId is available and enabled is true
  useEffect(() => {
    if (tradeId && enabled) {
      // Initial poll
      pollTradeStatus();

      // Set up polling interval (every 5 seconds)
      pollingIntervalRef.current = setInterval(pollTradeStatus, 5000);

      // Cleanup function
      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      };
    }
  }, [tradeId, enabled, pollTradeStatus]);

  return {
    pollTradeStatus,
  };
};
