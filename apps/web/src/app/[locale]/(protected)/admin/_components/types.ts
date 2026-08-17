import type { Role } from "@bloxswaps/database";
import type { ReactNode } from "react";

// Tab types for main categories
export enum MainTab {
  DASHBOARD = "dashboard",
  TRADES = "trades",
  USERS = "users",
  SYSTEM = "system",
  GIVEAWAYS = "giveaways",
  BLOG = "blog",
  PAGES = "pages",
  CATEGORIES = "categories",
  TAGS = "tags",
  BANNERS = "banners",
  AUTHORS = "authors",
  SETTINGS = "settings",
}

// Subtab types for each main tab
export enum TradeTab {
  RECENT = "recent-trades",
  USER = "user-trades",
  SEARCH = "search-trade",
}

export enum UserTab {
  BALANCE = "balance-management",
  TRANSACTIONS = "transactions",
  INVENTORY = "inventory",
  ACTIONS = "user-actions",
}

export enum SystemTab {
  TRADING = "trading",
  PRICES = "price-management",
  GROUPS = "item-groups",
}

export enum GiveawayTab {
  CREATE = "create-giveaway",
  MANAGE = "manage-giveaways",
}

// Navigation item interface
export interface NavigationItem {
  key: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  allowedRoles?: Role[];
}

// Tab item interface
export interface TabItem {
  key: string;
  title: string;
  disabled?: boolean;
  allowedRoles?: Role[];
}

// Component prop types
export interface AdminHeaderProps {
  activeTab: MainTab;
  navigationItems: NavigationItem[];
}
