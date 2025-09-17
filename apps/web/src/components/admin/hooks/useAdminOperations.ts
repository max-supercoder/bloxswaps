import { addToast } from '@heroui/react';
import { AdminSearchResultRobloxUser } from '@web/src/types/admin';
import { useCallback } from 'react';
import { useAdminContext } from '../providers/AdminProvider';
import { MainTab, TradeTab, UserTab } from '../types';
import { useAdminApi } from './useAdminApi';

/**
 * Hook for admin operations with enhanced UX and state management
 *
 * This hook provides high-level operations that combine API calls with
 * state updates, navigation, and user experience enhancements.
 */
export function useAdminOperations() {
  const { setIsLoading, setError } = useAdminContext();
  const { api } = useAdminApi({ setIsLoading, setError });
  const {
    selectedUser,
    tradingEnabled,
    setRecentTrades,
    setUserTrades,
    setSelectedUser,
    setTradingEnabled,
    setActiveMainTab,
    setActiveTradeTab,
    setActiveUserTab,
    setBalanceAmount,
  } = useAdminContext();

  // Trade operations
  const fetchRecentTrades = useCallback(async () => {
    const trades = await api.fetchRecentTrades();
    setRecentTrades(trades);
  }, [api, setRecentTrades]);

  const fetchUserTrades = useCallback(async () => {
    if (!selectedUser?.id) return;

    const trades = await api.fetchUserTrades(selectedUser.id.toString());
    setUserTrades(trades);

    // Auto-navigate to user trades tab
    setActiveMainTab(MainTab.TRADES);
    setActiveTradeTab(TradeTab.USER);
  }, [api, selectedUser, setUserTrades, setActiveMainTab, setActiveTradeTab]);

  // User operations
  const adjustBalance = useCallback(
    async (amount: number) => {
      if (!selectedUser?.username) return;

      try {
        await api.adjustBalance(selectedUser.username, amount);
        addToast({
          title: 'Success!',
          description: `Successfully ${amount > 0 ? `added ${amount} to` : `subtracted ${amount} from`} ${selectedUser.username}'s balance.`,
          color: 'success',
        });
      } catch (err: any) {
        addToast({
          title: 'Error',
          description: err.message || 'Failed to add balance.',
          color: 'danger',
        });
      }
    },
    [api, selectedUser]
  );

  // System operations
  const toggleTrading = useCallback(async () => {
    const newStatus = !tradingEnabled;
    await api.toggleTrading(newStatus);
    setTradingEnabled(newStatus);
  }, [api, tradingEnabled, setTradingEnabled]);

  const restartBot = useCallback(async () => {
    await api.restartBot();
  }, [api]);

  // Navigation operations
  const navigateToUserTab = useCallback(
    (tab: UserTab) => {
      setActiveMainTab(MainTab.USERS);
      setActiveUserTab(tab);
    },
    [setActiveMainTab, setActiveUserTab]
  );

  const navigateToTradeTab = useCallback(
    (tab: TradeTab) => {
      setActiveMainTab(MainTab.TRADES);
      setActiveTradeTab(tab);
    },
    [setActiveMainTab, setActiveTradeTab]
  );

  const handleUserSelection = useCallback(
    (user: AdminSearchResultRobloxUser | null) => {
      setSelectedUser(user);
    },
    [setSelectedUser]
  );

  return {
    // Trade operations
    fetchRecentTrades,
    fetchUserTrades,

    // User operations
    adjustBalance,

    // System operations
    toggleTrading,
    restartBot,

    // Navigation operations
    navigateToUserTab,
    navigateToTradeTab,
    handleUserSelection,
  };
}
