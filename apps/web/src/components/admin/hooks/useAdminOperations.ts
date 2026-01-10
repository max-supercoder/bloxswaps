import { addToast } from "@heroui/react";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { useCallback } from "react";
import { useAdminContext } from "../providers/AdminProvider";
import { MainTab, type TradeTab, type UserTab } from "../types";
import { useAdminApi } from "./useAdminApi";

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
    setSelectedUser,
    setTradingEnabled,
    setActiveMainTab,
    setActiveTradeTab,
    setActiveUserTab,
    setBalanceAmount,
  } = useAdminContext();

  const ensureUserSelected = useCallback(() => {
    const username = selectedUser?.username?.trim();
    if (!username) {
      addToast({
        title: "Error",
        description: "Please select a user first",
        color: "danger",
      });
      return null;
    }

    return username;
  }, [selectedUser]);

  // User operations
  const adjustBalance = useCallback(
    async (amount: number) => {
      const username = ensureUserSelected();
      if (!username) return;

      try {
        await api.adjustBalance(username, amount);
        const absoluteAmount = Math.abs(amount);
        const operation = amount > 0 ? `added ${absoluteAmount}` : `removed ${absoluteAmount}`;
        addToast({
          title: "Success!",
          description: `Successfully ${operation} from ${username}'s balance.`,
          color: "success",
        });
        setBalanceAmount("");
      } catch (err: unknown) {
        addToast({
          title: "Error",
          description: err instanceof Error ? err.message : "Failed to adjust balance.",
          color: "danger",
        });
      }
    },
    [api, ensureUserSelected, setBalanceAmount],
  );

  const banUser = useCallback(
    async (username?: string, reason?: string) => {
      const targetUsername = (username ?? selectedUser?.username ?? "").trim();
      if (!targetUsername) {
        addToast({
          title: "Error",
          description: "Please select a user first",
          color: "danger",
        });
        return;
      }

      await api.banUser(targetUsername, reason);
    },
    [api, selectedUser],
  );

  const unbanUser = useCallback(
    async (username?: string) => {
      const targetUsername = (username ?? selectedUser?.username ?? "").trim();
      if (!targetUsername) {
        addToast({
          title: "Error",
          description: "Please select a user first",
          color: "danger",
        });
        return;
      }

      await api.unbanUser(targetUsername);
    },
    [api, selectedUser],
  );

  // System operations
  const rescrapePrices = useCallback(async () => {
    await api.rescrapePrices();
  }, [api]);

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
    [setActiveMainTab, setActiveUserTab],
  );

  const navigateToTradeTab = useCallback(
    (tab: TradeTab) => {
      setActiveMainTab(MainTab.TRADES);
      setActiveTradeTab(tab);
    },
    [setActiveMainTab, setActiveTradeTab],
  );

  const handleUserSelection = useCallback(
    (user: AdminSearchResultRobloxUser | null) => {
      setSelectedUser(user);
    },
    [setSelectedUser],
  );

  return {
    // User operations
    adjustBalance,
    banUser,
    unbanUser,

    // System operations
    rescrapePrices,
    toggleTrading,
    restartBot,

    // Navigation operations
    navigateToUserTab,
    navigateToTradeTab,
    handleUserSelection,
  };
}
