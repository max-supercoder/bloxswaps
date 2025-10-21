import { User as UserType } from '@bloxswaps/database';
import { AdminSearchResultRobloxUser } from '@web/src/types/admin';
import { ReactNode } from 'react';

// Tab types for main categories
export enum MainTab {
  TRADES = 'trades',
  USERS = 'users',
  SYSTEM = 'system',
}

// Subtab types for each main tab
export enum TradeTab {
  RECENT = 'recent-trades',
  USER = 'user-trades',
}

export enum UserTab {
  BALANCE = 'balance-management',
  USER_TRADES = 'user-trades',
  ACTIONS = 'user-actions',
}

export enum SystemTab {
  BOT = 'bot-management',
  PRICES = 'price-management',
}

// Import and re-export TradeWithItemDetails from admin API
import type { TradeWithItemDetails as TradeWithItemDetailsType } from '@web/src/lib/api/admin';
export type TradeWithItemDetails = TradeWithItemDetailsType;

// Loading state type
export interface LoadingState {
  recentTrades: boolean;
  findUser: boolean;
  userTrades: boolean;
  addBalance: boolean;
  subtractBalance: boolean;
  toggleTrading: boolean;
  restartBot: boolean;
  banUser: boolean;
  unbanUser: boolean;
  rescrapePrices: boolean;
}

// Navigation item interface
export interface NavigationItem {
  key: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
}

// Tab item interface
export interface TabItem {
  key: string;
  title: string;
  disabled?: boolean;
}

// Admin state interface
export interface AdminState {
  // Tab states
  activeMainTab: MainTab;
  activeTradeTab: TradeTab;
  activeUserTab: UserTab;
  activeSystemTab: SystemTab;

  // Data states
  recentTrades: TradeWithItemDetails[];
  userTrades: TradeWithItemDetails[];
  selectedUser: AdminSearchResultRobloxUser | null;

  // Form states
  balanceAmount: string;

  // System states
  tradingEnabled: boolean;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;

  // Loading states
  isLoading: LoadingState;

  // Error handling
  error: AdminError | null;
}

// Admin actions interface
export interface AdminActions {
  // Tab actions
  setActiveMainTab: (tab: MainTab) => void;
  setActiveTradeTab: (tab: TradeTab) => void;
  setActiveUserTab: (tab: UserTab) => void;
  setActiveSystemTab: (tab: SystemTab) => void;

  // Data actions
  setRecentTrades: (trades: TradeWithItemDetails[]) => void;
  setUserTrades: (trades: TradeWithItemDetails[]) => void;
  setSelectedUser: (user: AdminSearchResultRobloxUser | null) => void;

  // Form actions
  setBalanceAmount: (amount: string) => void;

  // System actions
  setTradingEnabled: (enabled: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;

  // Loading actions
  setIsLoading: (loading: Partial<LoadingState>) => void;
  setError: (error: AdminError | null) => void;
}

// API response types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data: T;
  error?: string;
}

// Admin API service interface
export interface AdminApiService {
  fetchRecentTrades: () => Promise<TradeWithItemDetails[]>;
  fetchUserTrades: (userId: string) => Promise<TradeWithItemDetails[]>;
  findUser: (username: string) => Promise<UserType | null>;
  adjustBalance: (robloxUsername: string, amount: number) => Promise<void>;
  toggleTrading: (enabled: boolean) => Promise<void>;
  restartBot: () => Promise<void>;
  banUser: (robloxUsername: string, reason?: string) => Promise<void>;
  unbanUser: (robloxUsername: string) => Promise<void>;
  rescrapePrices: () => Promise<void>;
}

// Error types
export interface AdminError {
  code: string;
  message: string;
  details?: any;
}

// Component prop types
export interface AdminLayoutProps {
  children: ReactNode;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  onToggleSidebar: () => void;
  onToggleMobileMenu: () => void;
}

export interface AdminHeaderProps {
  activeTab: MainTab;
  navigationItems: NavigationItem[];
}

export interface AdminContentProps {
  activeMainTab: MainTab;
  activeTradeTab: TradeTab;
  activeUserTab: UserTab;
  activeSystemTab: SystemTab;
}

// Hook return types
export interface UseAdminStateReturn extends AdminState, AdminActions {
  currentNavigationItem: NavigationItem | undefined;
  isValidBalanceAmount: boolean;
  error: AdminError | null;
}

export interface UseAdminApiReturn {
  api: AdminApiService;
  clearError: () => void;
}
