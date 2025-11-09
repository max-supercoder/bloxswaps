"use client";

import { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { ReactNode } from "react";
import TabNavigation from "../TabNavigation";
import { SYSTEM_TAB_ITEMS, TRADE_TAB_ITEMS, USER_TAB_ITEMS } from "../constants";
import BotManagement from "../system/BotManagement";
import PriceManagement from "../system/PriceManagement";
import RecentTrades from "../trades/RecentTrades";
import UserTrades from "../trades/UserTrades";
import {
  LoadingState,
  MainTab,
  SystemTab,
  TradeTab,
  TradeWithItemDetails,
  UserTab,
} from "../types";
import BalanceManagement from "../users/BalanceManagement";
import UserActions from "../users/UserActions";
import UserSearch from "../users/UserSearch";

// Grouped prop interfaces for better organization
interface TabState {
  activeMainTab: MainTab;
  activeTradeTab: TradeTab;
  activeUserTab: UserTab;
  activeSystemTab: SystemTab;
}

interface AdminData {
  recentTrades: TradeWithItemDetails[];
  userTrades: TradeWithItemDetails[];
  selectedUser: AdminSearchResultRobloxUser | null;
}

interface FormState {
  searchUsername: string;
  userId: string;
  balanceAmount: string;
  tradingEnabled: boolean;
}

interface TabHandlers {
  onTradeTabChange: (tab: TradeTab) => void;
  onUserTabChange: (tab: UserTab) => void;
  onSystemTabChange: (tab: SystemTab) => void;
}

interface FormHandlers {
  setBalanceAmount: (amount: string) => void;
}

interface ApiOperations {
  onFetchRecentTrades: () => void;
  onFetchUserTrades: () => void;
  onAdjustBalance: (amount: number) => void;
  onBanUser: (username?: string, reason?: string) => void;
  onUnbanUser: (username?: string) => void;
  onRescrapePrices: () => void;
  onToggleTrading: () => void;
  onRestartBot: () => void;
  onNavigateToUserTab: (tab: UserTab) => void;
  onUserSelection: (user: AdminSearchResultRobloxUser | null) => void;
}

interface AdminContentRendererProps {
  tabState: TabState;
  data: AdminData;
  formState: FormState;
  isLoading: LoadingState;
  tabHandlers: TabHandlers;
  formHandlers: FormHandlers;
  operations: ApiOperations;
}

/**
 * Main content renderer that handles all admin panel content based on active tabs
 */
export default function AdminContentRenderer({
  tabState,
  data,
  formState,
  isLoading,
  tabHandlers,
  formHandlers,
  operations,
}: AdminContentRendererProps): ReactNode {
  // Destructure for easier access
  const { activeMainTab, activeTradeTab, activeUserTab, activeSystemTab } = tabState;
  const { recentTrades, userTrades, selectedUser } = data;
  const { balanceAmount, tradingEnabled } = formState;
  const { onTradeTabChange, onUserTabChange, onSystemTabChange } = tabHandlers;
  const { setBalanceAmount } = formHandlers;
  const {
    onFetchRecentTrades,
    onFetchUserTrades,
    onAdjustBalance,
    onBanUser,
    onUnbanUser,
    onRescrapePrices,
    onToggleTrading,
    onRestartBot,
    onNavigateToUserTab,
    onUserSelection,
  } = operations;
  switch (activeMainTab) {
    case MainTab.TRADES:
      return (
        <TradesContent
          activeTradeTab={activeTradeTab}
          isLoading={isLoading}
          recentTrades={recentTrades}
          selectedUser={selectedUser}
          userTrades={userTrades}
          onFetchRecentTrades={onFetchRecentTrades}
          onFetchUserTrades={onFetchUserTrades}
          onTradeTabChange={onTradeTabChange}
        />
      );

    case MainTab.USERS:
      return (
        <UsersContent
          activeUserTab={activeUserTab}
          balanceAmount={balanceAmount}
          isLoading={isLoading}
          selectedUser={selectedUser}
          setBalanceAmount={setBalanceAmount}
          onAdjustBalance={onAdjustBalance}
          onBanUser={onBanUser}
          onFetchUserTrades={onFetchUserTrades}
          onNavigateToUserTab={onNavigateToUserTab}
          onUnbanUser={onUnbanUser}
          onUserSelection={onUserSelection}
          onUserTabChange={onUserTabChange}
        />
      );

    case MainTab.SYSTEM:
      return (
        <SystemContent
          activeSystemTab={activeSystemTab}
          isLoading={isLoading}
          tradingEnabled={tradingEnabled}
          onRescrapePrices={onRescrapePrices}
          onRestartBot={onRestartBot}
          onSystemTabChange={onSystemTabChange}
          onToggleTrading={onToggleTrading}
        />
      );

    default:
      return null;
  }
}

/**
 * Trades section content component
 */
interface TradesContentProps {
  activeTradeTab: TradeTab;
  recentTrades: TradeWithItemDetails[];
  userTrades: TradeWithItemDetails[];
  selectedUser: AdminSearchResultRobloxUser | null;
  isLoading: LoadingState;
  onTradeTabChange: (tab: TradeTab) => void;
  onFetchRecentTrades: () => void;
  onFetchUserTrades: () => void;
}

function TradesContent({
  activeTradeTab,
  recentTrades,
  selectedUser,
  userTrades,
  isLoading,
  onTradeTabChange,
  onFetchRecentTrades,
  onFetchUserTrades,
}: TradesContentProps) {
  return (
    <>
      <TabNavigation
        ariaLabel="Trade options"
        disabledKeys={TRADE_TAB_ITEMS.map((tab) => tab.key)}
        selectedKey={activeTradeTab}
        tabs={TRADE_TAB_ITEMS}
        onSelectionChange={(key) => onTradeTabChange(key as TradeTab)}
      />

      {activeTradeTab === TradeTab.RECENT ? (
        <RecentTrades
          isLoading={isLoading.recentTrades}
          trades={recentTrades}
          onRefresh={onFetchRecentTrades}
        />
      ) : (
        <UserTrades
          isLoading={isLoading.userTrades}
          selectedUser={selectedUser}
          trades={userTrades}
          onFetchTrades={onFetchUserTrades}
        />
      )}
    </>
  );
}

/**
 * Users section content component
 */
interface UsersContentProps {
  activeUserTab: UserTab;
  selectedUser: AdminSearchResultRobloxUser | null;
  balanceAmount: string;
  isLoading: LoadingState;
  onUserTabChange: (tab: UserTab) => void;
  setBalanceAmount: (amount: string) => void;
  onAdjustBalance: (amount: number) => void;
  onBanUser: (username?: string, reason?: string) => void;
  onUnbanUser: (username?: string) => void;
  onNavigateToUserTab: (tab: UserTab) => void;
  onFetchUserTrades: () => void;
  onUserSelection: (user: AdminSearchResultRobloxUser | null) => void;
}

function UsersContent({
  activeUserTab,
  selectedUser,
  balanceAmount,
  isLoading,
  onUserTabChange,
  setBalanceAmount,
  onBanUser,
  onUnbanUser,
  onAdjustBalance,
  onNavigateToUserTab,
  onUserSelection,
}: UsersContentProps) {
  const handleUserSelect = (user: AdminSearchResultRobloxUser | null) => {
    onUserSelection(user);
    if (user) {
      onNavigateToUserTab(UserTab.BALANCE);
    }
  };

  return (
    <>
      <UserSearch
        selectedUser={selectedUser}
        onUserRemove={() => handleUserSelect(null)}
        onUserSelect={handleUserSelect}
      />

      <TabNavigation
        ariaLabel="User options"
        disabledKeys={USER_TAB_ITEMS.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeUserTab}
        tabs={USER_TAB_ITEMS}
        onSelectionChange={(key) => onUserTabChange(key as UserTab)}
      />

      {activeUserTab === UserTab.BALANCE && (
        <BalanceManagement
          balanceAmount={balanceAmount}
          isLoading={isLoading}
          selectedUser={selectedUser}
          setBalanceAmount={setBalanceAmount}
          onAdjustBalance={onAdjustBalance}
        />
      )}
      {activeUserTab === UserTab.USER_TRADES && (
        <div className="text-center p-8">
          <h3 className="text-lg font-bold">User Trades</h3>
          <p className="text-gray-500">
            {selectedUser
              ? "This feature is coming soon."
              : "Please select a user to view their trades."}
          </p>
        </div>
      )}
      {activeUserTab === UserTab.ACTIONS && (
        <UserActions
          isLoading={{
            banUser: isLoading.banUser,
            unbanUser: isLoading.unbanUser,
          }}
          selectedUser={selectedUser}
          onBanUser={onBanUser}
          onUnbanUser={onUnbanUser}
        />
      )}
    </>
  );
}

/**
 * System section content component
 */
interface SystemContentProps {
  activeSystemTab: SystemTab;
  tradingEnabled: boolean;
  isLoading: LoadingState;
  onSystemTabChange: (tab: SystemTab) => void;
  onToggleTrading: () => void;
  onRestartBot: () => void;
  onRescrapePrices: () => void;
}

function SystemContent({
  activeSystemTab,
  tradingEnabled,
  isLoading,
  onSystemTabChange,
  onToggleTrading,
  onRestartBot,
  onRescrapePrices,
}: SystemContentProps) {
  return (
    <>
      <TabNavigation
        ariaLabel="System options"
        disabledKeys={SYSTEM_TAB_ITEMS.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeSystemTab}
        tabs={SYSTEM_TAB_ITEMS}
        onSelectionChange={(key) => onSystemTabChange(key as SystemTab)}
      />

      {activeSystemTab === SystemTab.BOT && (
        <BotManagement
          isLoading={{
            toggleTrading: isLoading.toggleTrading,
            restartBot: isLoading.restartBot,
          }}
          tradingEnabled={tradingEnabled}
          onRestartBot={onRestartBot}
          onToggleTrading={onToggleTrading}
        />
      )}
      {activeSystemTab === SystemTab.PRICES && (
        <PriceManagement isLoading={isLoading.rescrapePrices} onRescrapePrices={onRescrapePrices} />
      )}
    </>
  );
}
