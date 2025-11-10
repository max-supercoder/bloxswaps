"use client";

import { useAdminOperations } from "../hooks/useAdminOperations";
import { useAdminContext } from "../providers/AdminProvider";
import AdminContentRenderer from "./AdminContentRenderer";

/**
 * Admin Content Component
 *
 * A clean wrapper that connects the AdminContentRenderer with the admin context.
 * This component eliminates the need for extensive prop drilling by using the
 * admin context to provide all necessary data and handlers.
 *
 * Uses grouped props pattern to reduce complexity from 25+ individual props
 * to 7 logical groups for better maintainability and type safety.
 */
function AdminContent() {
  const {
    // State
    activeMainTab,
    activeTradeTab,
    activeUserTab,
    activeSystemTab,
    recentTrades,
    userTrades,
    selectedUser,
    balanceAmount,
    tradingEnabled,
    isLoading,

    // State setters
    setActiveTradeTab,
    setActiveUserTab,
    setActiveSystemTab,
    setBalanceAmount,
  } = useAdminContext();

  // Get operations separately to avoid circular dependency
  const operations = useAdminOperations();

  return (
    <AdminContentRenderer
      data={{
        recentTrades,
        userTrades,
        selectedUser,
      }}
      formHandlers={{
        setBalanceAmount,
      }}
      formState={{
        balanceAmount,
        tradingEnabled,
        searchUsername: "",
        userId: "",
      }}
      isLoading={isLoading}
      operations={{
        onFetchRecentTrades: operations.fetchRecentTrades,
        onFetchUserTrades: operations.fetchUserTrades,
        onAdjustBalance: operations.adjustBalance,
        onBanUser: operations.banUser,
        onUnbanUser: operations.unbanUser,
        onRescrapePrices: operations.rescrapePrices,
        onToggleTrading: operations.toggleTrading,
        onRestartBot: operations.restartBot,
        onNavigateToUserTab: operations.navigateToUserTab,
        onUserSelection: operations.handleUserSelection,
      }}
      tabHandlers={{
        onTradeTabChange: setActiveTradeTab,
        onUserTabChange: setActiveUserTab,
        onSystemTabChange: setActiveSystemTab,
      }}
      tabState={{
        activeMainTab,
        activeTradeTab,
        activeUserTab,
        activeSystemTab,
      }}
    />
  );
}

// Export with memo for performance optimization
export default AdminContent;
