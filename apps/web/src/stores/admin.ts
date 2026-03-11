import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { create } from "zustand";

interface AdminState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  selectedUser: AdminSearchResultRobloxUser | null;
  balanceAmount: string;
  tradingEnabled: boolean;
}

interface AdminActions {
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
  setSelectedUser: (user: AdminSearchResultRobloxUser | null) => void;
  clearSelectedUser: () => void;
  setBalanceAmount: (amount: string) => void;
  setTradingEnabled: (enabled: boolean) => void;
}

export const useAdminStore = create<AdminState & AdminActions>((set) => ({
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  selectedUser: null,
  balanceAmount: "",
  tradingEnabled: false,

  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  toggleMobileMenu: () =>
    set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),
  setSelectedUser: (user) => set({ selectedUser: user }),
  clearSelectedUser: () => set({ selectedUser: null, balanceAmount: "" }),
  setBalanceAmount: (amount) => set({ balanceAmount: amount }),
  setTradingEnabled: (enabled) => set({ tradingEnabled: enabled }),
}));
