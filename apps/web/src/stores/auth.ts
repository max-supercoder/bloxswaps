import { Role } from '@packages/database/index';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import api from '../lib/api';
interface User {
  id: string;
  robloxUsername?: string;
  robloxDisplayName?: string;
  robloxUserId?: string;
  siteBalance: number;
  roles?: Role[];
}

interface IUser extends User {
  avatar: string;
}

interface AuthState {
  user: IUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  passphrase: string | null;
  getPassphrase: (username: string) => Promise<string>;
  verifyLogin: (username: string) => Promise<boolean>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  clearUser: () => void;
  fetchAvatar: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  setIdentity: (identity: {
    username: string;
    displayName?: string;
    userId?: string;
    avatarUrl?: string;
  }) => Promise<boolean>;
}

const fetchRobloxAvatar = async (userId: string): Promise<string> => {
  if (!userId) return '';

  try {
    const response = await fetch(`/api/roblox/avatar/${userId}`);

    if (response.ok) {
      const data = await response.json();
      return data.imageUrl || '';
    }
  } catch (error) {
    return '';
  }

  return '';
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isLoading: true,
      isAuthenticated: false,
      error: null,
      passphrase: null,

      setUser: async (user) => {
        if (user) {
          let avatarUrl = '';
          const robloxUsername = user.robloxUsername || user.id;

          if (user.robloxUserId) {
            try {
              const response = await fetch(`/api/roblox/avatar/${user.robloxUserId}`);

              if (response.ok) {
                const data = await response.json();
                avatarUrl = data.imageUrl || '';
              }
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

      getPassphrase: async (username: string) => {
        try {
          set({ isLoading: true, error: null, passphrase: null });
          const response = await api.post('/auth/passphrase', { username });

          const passphraseValue = response.data.data?.passphrase || response.data.passphrase;

          if (!passphraseValue) {
            throw new Error('No passphrase received from server');
          }

          set({ passphrase: passphraseValue });
          return passphraseValue;
        } catch (error: any) {
          set({ error: error.response?.data?.message || 'Failed to get passphrase' });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      verifyLogin: async (username: string) => {
        try {
          set({ isLoading: true, error: null });
          const response = await api.post('/auth/login', { username });

          const userData = response.data.data.user || {};
          const user: IUser = {
            id: userData.id || `user_${Date.now()}`,
            robloxUsername: username,
            robloxDisplayName: username,
            robloxUserId: userData.robloxUserId || '',
            roles: userData.roles || [],
            siteBalance: userData.siteBalance || 0,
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
            error: error.response?.data?.message || 'Login verification failed',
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
          set({
            user: null,
            isAuthenticated: false,
            passphrase: null,
          });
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
    }
  )
);
