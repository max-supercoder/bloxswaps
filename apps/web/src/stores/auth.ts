import { Decimal } from 'decimal.js';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { deleteAuthCookie } from '../app/actions';
import api, { getUserBalance } from '../lib/api';
import { fetchRobloxAvatar } from '../utils/roblox';
import { useInventoryStore } from './inventory';
interface IUser {
  id: string;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxUserId: string;
  roles: string[];
  avatar: string;
  siteBalance: Decimal;
}

interface AuthState {
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  user: IUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  passphrase: string | null;
  isPassphraseLoading: boolean;
  isInitialized: boolean;
  getPassphrase: (username: string) => Promise<string>;
  verifyLogin: (username: string) => Promise<boolean>;
  logout: () => Promise<void>;
  setUser: (user: Omit<IUser, 'avatar'> | null) => void;
  clearUser: () => void;
  fetchAvatar: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  setIdentity: (identity: {
    username: string;
    displayName?: string;
    userId?: string;
    avatarUrl?: string;
  }) => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isLoginModalOpen: false,
      openLoginModal: () => set({ isLoginModalOpen: true }),
      closeLoginModal: () => set({ isLoginModalOpen: false }),
      user: null,
      isLoading: true,
      isAuthenticated: false,
      error: null,
      passphrase: null,
      isPassphraseLoading: false,
      isInitialized: false,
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

      setLoading: (isLoading: boolean) => {
        set({ isLoading });
      },

      setInitialized: (initialized: boolean) => {
        set({ isInitialized: initialized });
      },

      getPassphrase: async (username: string) => {
        try {
          set({ isPassphraseLoading: true, error: null, passphrase: null });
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
        try {
          set({ isLoading: true, error: null });
          const response = await api.post('/auth/login', { username });
          const balance = await getUserBalance();

          const userData = response.data.data.user || {};

          const user: IUser = {
            id: userData.id,
            robloxUsername: username,
            robloxDisplayName: username,
            robloxUserId: userData.robloxUserId,
            roles: userData.roles || [],
            siteBalance: balance ?? new Decimal(0),
            avatar: '',
          };

          set({
            user,
            isAuthenticated: true,
            passphrase: null,
          });

          if (user.robloxUserId) {
            const avatarUrl = await fetchRobloxAvatar(user.robloxUserId);
            set({
              user: {
                ...user,
                avatar: avatarUrl,
              },
            });
          }

          return true;
        } catch (error: any) {
          set({
            error: error.message || 'Login verification failed',
            isAuthenticated: false,
          });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try {
          set({ isLoading: true, error: null });
          await api.post('/auth/logout');
          useInventoryStore.getState().resetUserState();
          await deleteAuthCookie();
          get().clearUser();

          // Reset session tracking to avoid unnecessary API calls after logout
          // resetSessionTracking(); // Will uncomment when import works
        } catch (error: any) {
          set({ error: error.response?.data?.message || 'Logout failed' });
        } finally {
          set({ isLoading: false });
        }
      },

      fetchAvatar: async () => {
        const { user } = get();
        if (!user || !user.robloxUserId) return;

        try {
          set({ isLoading: true });

          const avatarUrl = await fetchRobloxAvatar(user.robloxUserId);
          if (avatarUrl) {
            set({
              user: {
                ...user,
                avatar: avatarUrl,
              },
            });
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

          set({
            user: updatedUser,
            isAuthenticated: true,
          });

          return true;
        } catch (error) {
          return false;
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'bloxswaps-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        // Don't persist isInitialized, isLoading, error, passphrase, etc.
        // These should reset on each app load
      }),
    }
  )
);
