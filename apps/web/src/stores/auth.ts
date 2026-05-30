import { isAxiosError } from "axios";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { AuthUser } from "../@types/auth";
import { deleteAuthCookie, hasAuthCookie } from "../app/actions";
import { apiService } from "../lib/api";
import { affiliate } from "../lib/api/affiliate";
import { auth } from "../lib/api/auth";
import { user as userApi } from "../lib/api/user";
import { fetchRobloxAvatar } from "../utils/roblox";
import { useInventoryStore } from "./inventory";
import { getSessionStorage } from "./storage";

interface AuthState {
  user: AuthUser | null;
  siteBalance: number;
  avatarUrl?: string;
  isAuthenticated: boolean;
  isLoginModalOpen: boolean;
  isLoading: boolean;
  error: string | null;
  passphrase: string | null;
  isPassphraseLoading: boolean;
  isInitialized: boolean;
  _hasHydrated: boolean;
}

interface AuthActions {
  openLoginModal: () => void;
  closeLoginModal: () => void;
  getPassphrase: (username: string) => Promise<string>;
  verifyLogin: (username: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateBalance: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  setUser: (user: Omit<AuthUser, "avatar"> | null) => void;
  setSiteBalance: (siteBalance: number) => void;
  clearUser: () => void;
  fetchAvatar: () => Promise<string | undefined>;
  setLoading: (isLoading: boolean) => void;
  initializeUser: () => void;
  setAppliedCode: (code: string | null) => void;
  setIdentity: (identity: {
    username: string;
    displayName?: string;
    userId?: string;
    avatarUrl?: string;
  }) => Promise<boolean>;
}

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      user: null,
      siteBalance: 0,
      avatarUrl: undefined,
      isAuthenticated: false,
      isLoginModalOpen: false,
      isLoading: true,
      error: null,
      passphrase: null,
      isPassphraseLoading: false,
      isInitialized: false,
      _hasHydrated: false,

      openLoginModal: () => set({ isLoginModalOpen: true }),
      closeLoginModal: () => set({ isLoginModalOpen: false }),

      setUser: (user) => {
        if (user) {
          const robloxUsername = user.robloxUsername;

          if (user.robloxUserId) {
            get()
              .fetchAvatar()
              .catch(() => {});
          }

          const userWithExtras: AuthUser = {
            ...user,
            robloxUsername: robloxUsername,
            robloxDisplayName: user.robloxDisplayName || robloxUsername,
          };

          set({ user: userWithExtras, isAuthenticated: true });
        } else {
          set({ user: null, isAuthenticated: false });
        }
      },

      setSiteBalance: (siteBalance: number) => set({ siteBalance }),

      clearUser: () => {
        set({ user: null, isAuthenticated: false, passphrase: null });
      },

      setLoading: (isLoading: boolean) => set({ isLoading }),
      setAppliedCode: (code: string | null) => {
        set((state) => ({
          user: state.user
            ? { ...state.user, appliedCode: code ?? undefined }
            : null,
        }));
      },

      getPassphrase: async (username: string) => {
        set({ isPassphraseLoading: true, error: null, passphrase: null });
        try {
          const passphraseValue = await auth.getPassphrase(username);
          if (!passphraseValue) {
            throw new Error("No passphrase received from server");
          }
          set({ isPassphraseLoading: false, passphrase: passphraseValue });
          return passphraseValue;
        } catch (error: unknown) {
          console.error(error);
          set({
            error:
              error instanceof Error
                ? error.message
                : "Failed to get passphrase",
          });
          throw error;
        } finally {
          set({ isPassphraseLoading: false });
        }
      },

      verifyLogin: async (username: string) => {
        set({ isLoading: true, error: null });
        try {
          const loginData = await auth.login(username);

          const [balance, appliedCode] = await Promise.all([
            apiService.user.getBalance(),
            apiService.affiliate.getAppliedCode(),
          ]);

          const userData = loginData.user || {};
          const user: AuthUser = {
            id: userData.id,
            robloxUsername: username,
            robloxDisplayName: userData.robloxDisplayName || username,
            robloxUserId: userData.robloxUserId,
            roles: userData.roles || [],
            appliedCode: appliedCode ? appliedCode.code : undefined,
          };
          set({
            user,
            siteBalance: balance.toNumber(),
            isAuthenticated: true,
            passphrase: null,
          });

          if (user.robloxUserId) {
            const avatarUrl = await fetchRobloxAvatar(user.robloxUserId);
            set({ user, avatarUrl });
          }
          return true;
        } catch (error: unknown) {
          set({
            error:
              error instanceof Error
                ? error.message
                : "Login verification failed",
            isAuthenticated: false,
          });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        set({ isLoading: true, error: null });
        try {
          await auth.logout();
          useInventoryStore.getState().resetUserState();
          await deleteAuthCookie();
          get().clearUser();
        } catch (error: unknown) {
          set({
            error:
              error instanceof Error ? error.message : "Unknown logout error",
          });
        } finally {
          set({ isLoading: false });
        }
      },

      updateBalance: async () => {
        const { user } = get();
        if (!user) return;
        try {
          const siteBalance = (await apiService.user.getBalance()).toNumber();
          set({ siteBalance });
        } catch (error) {
          console.error("Failed to update balance", error);
        }
      },

      // Full refresh of user + balance + applied code (e.g. after a completed
      // trade). Unlike updateBalance it also re-syncs the user/applied code.
      refreshBalance: async () => {
        try {
          const hasCookie = await hasAuthCookie();
          const [sessionData, userBalance, appliedCode] = await Promise.all([
            hasCookie ? apiService.auth.getSession() : Promise.resolve(null),
            apiService.user.getBalance(),
            apiService.affiliate.getAppliedCode(),
          ]);

          if (sessionData?.user && userBalance !== undefined) {
            get().setUser({
              appliedCode: appliedCode?.code,
              ...sessionData.user,
            });
            get().setSiteBalance(userBalance.toNumber());
          } else {
            console.warn(
              "Failed to update balance: Missing session data or user balance.",
            );
          }
        } catch (error) {
          console.error("Failed to update user balance:", error);
        }
      },

      fetchAvatar: async () => {
        const { user } = get();
        if (!user || !user.robloxUserId) return;
        set({ isLoading: true });
        try {
          const avatarUrl = await fetchRobloxAvatar(user.robloxUserId);

          if (avatarUrl) {
            set({ avatarUrl });
          }

          return avatarUrl;
        } catch {
        } finally {
          set({ isLoading: false });
        }
      },

      setIdentity: async (identity: {
        username: string;
        displayName?: string;
        userId?: string;
        avatarUrl?: string;
      }) => {
        const { user } = get();
        if (!user) return false;
        try {
          set({ isLoading: true });
          const updatedUser: AuthUser = {
            ...user,
            robloxUsername: identity.username || user.robloxUsername,
            robloxDisplayName:
              identity.displayName ||
              user.robloxDisplayName ||
              identity.username,
            robloxUserId: identity.userId || user.robloxUserId || "",
          };
          set({
            user: updatedUser,
            isAuthenticated: true,
            avatarUrl: identity.avatarUrl || get().avatarUrl || "",
          });
          return true;
        } catch (_error) {
          return false;
        } finally {
          set({ isLoading: false });
        }
      },
      initializeUser: async () => {
        const isInitialized = get().isInitialized;
        const isClient = typeof window !== "undefined";

        if (isInitialized || !isClient) return;
        try {
          const user = (await auth.getSession()).user;
          const appliedCodeData = await affiliate.getAppliedCode();
          const balance = await userApi.getBalance();

          get().setUser({
            ...user,
            appliedCode: appliedCodeData ? appliedCodeData.code : undefined,
          });

          get().setSiteBalance(balance.toNumber());
          get().setLoading(false);
          set({
            isInitialized: true,
          });
        } catch (e) {
          if (isAxiosError(e) && e.response?.status === 403) {
            useInventoryStore.getState().resetUserState();
            await deleteAuthCookie();
            get().clearUser();
          }
          set({
            isInitialized: true,
            isLoading: false,
          });
        }
      },
    }),
    {
      name: "auth",
      storage: createJSONStorage(getSessionStorage),
      partialize: ({ isAuthenticated, user, siteBalance, avatarUrl }) => ({
        user,
        isAuthenticated,
        siteBalance,
        avatarUrl,
      }),
    },
  ),
);

const unsub = useAuthStore.persist.onFinishHydration(() => {
  useAuthStore.setState({ _hasHydrated: true });
  unsub();
});

if (useAuthStore.persist.hasHydrated()) {
  useAuthStore.setState({ _hasHydrated: true });
}
