import { Decimal } from 'decimal.js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { deleteAuthCookie } from '../app/actions';
import { apiService } from '../lib/api';
import { api } from '../lib/api/instance';
import { fetchRobloxAvatar } from '../utils/roblox';
import { useInventoryStore } from './inventory';

// State
interface IUser {
  id: string;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxUserId: string;
  roles: string[];
  avatar: string;
  siteBalance: Decimal;
  appliedCode?: string | null;
}

interface AuthState {
  user: IUser | null;
  isAuthenticated: boolean;
  isLoginModalOpen: boolean;
  isLoading: boolean;
  error: string | null;
  passphrase: string | null;
  isPassphraseLoading: boolean;
  isInitialized: boolean;
}

// Actions
interface AuthActions {
  openLoginModal: () => void;
  closeLoginModal: () => void;
  getPassphrase: (username: string) => Promise<string>;
  verifyLogin: (username: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateBalance: () => Promise<void>;
  setUser: (user: Omit<IUser, 'avatar'> | null) => void;
  clearUser: () => void;
  fetchAvatar: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  setInitialized: (isInitialized: boolean) => void;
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
      // Initial State
      user: null,
      isAuthenticated: false,
      isLoginModalOpen: false,
      isLoading: true,
      error: null,
      passphrase: null,
      isPassphraseLoading: false,
      isInitialized: false,

      // Actions
      openLoginModal: () => set({ isLoginModalOpen: true }),
      closeLoginModal: () => set({ isLoginModalOpen: false }),

      setUser: async (user) => {
        if (user) {
          let avatarUrl = '';
          const robloxUsername = user.robloxUsername || user.id;

          if (user.robloxUserId) {
            try {
              avatarUrl = await fetchRobloxAvatar(user.robloxUserId);
            } catch (error) {
              // Silent fail
            }
          }

          const userWithExtras: IUser = {
            ...user,
            robloxUsername: robloxUsername,
            robloxDisplayName: user.robloxDisplayName || robloxUsername,
            siteBalance: user.siteBalance,
            avatar: avatarUrl,
          };

          set({ user: userWithExtras, isAuthenticated: true });
        } else {
          set({ user: null, isAuthenticated: false });
        }
      },

      clearUser: () => {
        set({ user: null, isAuthenticated: false, passphrase: null });
      },

      setLoading: (isLoading: boolean) => set({ isLoading }),
      setInitialized: (isInitialized: boolean) => set({ isInitialized }),
      setAppliedCode: (code: string | null) => {
        set((state) => ({
          user: state.user ? { ...state.user, appliedCode: code } : null,
        }));
      },

      getPassphrase: async (username: string) => {
        set({ isPassphraseLoading: true, error: null, passphrase: null });
        try {
          const response = await api.post('/auth/passphrase', { username });
          const passphraseValue = response.data.data?.passphrase || response.data.passphrase;
          if (!passphraseValue) {
            throw new Error('No passphrase received from server');
          }
          set({ isPassphraseLoading: false, passphrase: passphraseValue });
          return passphraseValue;
        } catch (error: any) {
          console.error(error);
          set({ error: error.message || 'Failed to get passphrase' });
          throw error;
        } finally {
          set({ isPassphraseLoading: false });
        }
      },

      verifyLogin: async (username: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await api.post('/auth/login', { username });
          const balance = await apiService.user.getBalance();
          const appliedCode = (await apiService.affiliate.getAppliedCode()) || null;
          const userData = response.data.data.user || {};
          const user: IUser = {
            id: userData.id,
            robloxUsername: username,
            robloxDisplayName: username,
            robloxUserId: userData.robloxUserId,
            roles: userData.roles || [],
            siteBalance: balance ?? new Decimal(0),
            avatar: '',
            appliedCode: appliedCode?.code || null,
          };
          set({ user, isAuthenticated: true, passphrase: null });

          if (user.robloxUserId) {
            const avatarUrl = await fetchRobloxAvatar(user.robloxUserId);
            set({ user: { ...user, avatar: avatarUrl } });
          }
          return true;
        } catch (error: any) {
          set({ error: error.message || 'Login verification failed', isAuthenticated: false });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        set({ isLoading: true, error: null });
        try {
          await api.post('/auth/logout');
          useInventoryStore.getState().resetUserState();
          await deleteAuthCookie();
          get().clearUser();
        } catch (error: any) {
          set({ error: error.response?.data?.message || 'Logout failed' });
        } finally {
          set({ isLoading: false });
        }
      },

      updateBalance: async () => {
        const { user } = get();
        if (!user) return;
        try {
          const balance = await apiService.user.getBalance();
          set({ user: { ...user, siteBalance: balance } });
        } catch (error) {
          console.error('Failed to update balance', error);
        }
      },

      fetchAvatar: async () => {
        const { user } = get();
        if (!user || !user.robloxUserId) return;
        set({ isLoading: true });
        try {
          const avatarUrl = await fetchRobloxAvatar(user.robloxUserId);
          if (avatarUrl) {
            set({ user: { ...user, avatar: avatarUrl } });
          }
        } catch (error) {
          // Silent fail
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
          const updatedUser: IUser = {
            ...user,
            robloxUsername: identity.username || user.robloxUsername,
            robloxDisplayName: identity.displayName || user.robloxDisplayName || identity.username,
            robloxUserId: identity.userId || user.robloxUserId || '',
            avatar: identity.avatarUrl || user.avatar || '',
          };
          set({ user: updatedUser, isAuthenticated: true });
          return true;
        } catch (error) {
          return false;
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);
