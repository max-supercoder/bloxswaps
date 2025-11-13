import { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { useCallback, useMemo, useState } from "react";
import { DEFAULT_VALUES, INITIAL_LOADING_STATE, MAIN_NAVIGATION_ITEMS } from "../constants";
import {
  AdminActions,
  AdminError,
  AdminState,
  LoadingState,
  MainTab,
  SystemTab,
  TradeTab,
  TradeWithItemDetails,
  UseAdminStateReturn,
  UserTab,
} from "../types";

/**
 * Custom hook for managing the admin panel's state.
 *
 * This hook centralizes state management for the admin panel,
 * providing a single source of truth for UI state, data, and form inputs.
 */
export const useAdminState = (): UseAdminStateReturn => {
  // Tab states
  const [activeMainTab, setActiveMainTab] = useState<MainTab>(DEFAULT_VALUES.ACTIVE_MAIN_TAB);
  const [activeTradeTab, setActiveTradeTab] = useState<TradeTab>(DEFAULT_VALUES.ACTIVE_TRADE_TAB);
  const [activeUserTab, setActiveUserTab] = useState<UserTab>(DEFAULT_VALUES.ACTIVE_USER_TAB);
  const [activeSystemTab, setActiveSystemTab] = useState<SystemTab>(
    DEFAULT_VALUES.ACTIVE_SYSTEM_TAB,
  );

  // Data states
  const [recentTrades, setRecentTrades] = useState<TradeWithItemDetails[]>([]);
  const [userTrades, setUserTrades] = useState<TradeWithItemDetails[]>([]);
  const [selectedUser, setSelectedUser] = useState<AdminSearchResultRobloxUser | null>(null);

  // Form states
  const [balanceAmount, setBalanceAmount] = useState<string>("");

  // System states
  const [tradingEnabled, setTradingEnabled] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    DEFAULT_VALUES.SIDEBAR_COLLAPSED,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(DEFAULT_VALUES.MOBILE_MENU_OPEN);

  // Loading states
  const [loadingState, setLoadingState] = useState<LoadingState>(INITIAL_LOADING_STATE);
  const [error, setError] = useState<AdminError | null>(null);

  const setIsLoading = useCallback((loading: Partial<LoadingState>) => {
    setLoadingState((prev) => ({ ...prev, ...loading }));
  }, []);

  // Memoized computed values
  const currentNavigationItem = useMemo(
    () => MAIN_NAVIGATION_ITEMS.find((item) => item.key === activeMainTab),
    [activeMainTab],
  );

  const isValidBalanceAmount = useMemo(() => {
    const amount = parseFloat(balanceAmount);
    return !Number.isNaN(amount) && amount > 0;
  }, [balanceAmount]);

  const isLoading = useMemo(
    () => ({
      ...INITIAL_LOADING_STATE,
      ...loadingState,
    }),
    [loadingState],
  );

  // State and actions bundled together
  const state: AdminState = {
    activeMainTab,
    activeTradeTab,
    activeUserTab,
    activeSystemTab,
    recentTrades,
    userTrades,
    selectedUser,
    balanceAmount,
    tradingEnabled,
    sidebarCollapsed,
    mobileMenuOpen,
    isLoading,
    error,
  };

  const actions: AdminActions = {
    setActiveMainTab,
    setActiveTradeTab,
    setActiveUserTab,
    setActiveSystemTab,
    setRecentTrades,
    setUserTrades,
    setSelectedUser,
    setBalanceAmount,
    setTradingEnabled,
    setSidebarCollapsed,
    setMobileMenuOpen,
    setIsLoading,
    setError,
  };

  return {
    ...state,
    ...actions,
    currentNavigationItem,
    isValidBalanceAmount,
  };
};

/**
 * Hook for managing mobile menu state with responsive behavior
 */
export const useMobileMenu = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleMobileMenu = useCallback(() => {
    setMobileMenuOpen((prev) => !prev);
  }, []);

  const closeMobileMenu = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  const openMobileMenu = useCallback(() => {
    setMobileMenuOpen(true);
  }, []);

  return {
    mobileMenuOpen,
    toggleMobileMenu,
    closeMobileMenu,
    openMobileMenu,
    setMobileMenuOpen,
  };
};

/**
 * Hook for managing sidebar state
 */
export const useSidebar = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    DEFAULT_VALUES.SIDEBAR_COLLAPSED,
  );

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const collapseSidebar = useCallback(() => {
    setSidebarCollapsed(true);
  }, []);

  const expandSidebar = useCallback(() => {
    setSidebarCollapsed(false);
  }, []);

  return {
    sidebarCollapsed,
    toggleSidebar,
    collapseSidebar,
    expandSidebar,
    setSidebarCollapsed,
  };
};

/**
 * Hook for managing loading states with type safety
 */
export const useLoadingState = (initialState: LoadingState = INITIAL_LOADING_STATE) => {
  const [isLoading, setIsLoadingState] = useState<LoadingState>(initialState);

  const setLoading = useCallback((key: keyof LoadingState, value: boolean) => {
    setIsLoadingState((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setMultipleLoading = useCallback((updates: Partial<LoadingState>) => {
    setIsLoadingState((prev) => ({ ...prev, ...updates }));
  }, []);

  const resetLoading = useCallback(() => {
    setIsLoadingState(INITIAL_LOADING_STATE);
  }, []);

  const isAnyLoading = Object.values(isLoading).some(Boolean);

  return {
    isLoading,
    setLoading,
    setMultipleLoading,
    resetLoading,
    isAnyLoading,
    setIsLoading: setIsLoadingState,
  };
};
