import type {
  FriendChallengeBotResponseDto,
  LoginRequestDto,
} from "@bloxswaps/dto";
import { isAxiosError } from "axios";
import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  subscribeWithSelector,
} from "zustand/middleware";
import type { AuthUser } from "../@types/auth";
import { deleteAuthCookie } from "../app/actions";
import { apiService } from "../lib/api";
import { affiliate } from "../lib/api/affiliate";
import { auth } from "../lib/api/auth";
import { user as userApi } from "../lib/api/user";
import { getQueryClient } from "../lib/queryClient";
import { fetchRobloxAvatar } from "../utils/roblox";
import { useInventoryStore } from "./inventory";
import { getSessionStorage } from "./storage";
import { useTradeStore } from "./trade";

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
  friendChallengeBots: FriendChallengeBotResponseDto[] | null;
  isFriendChallengeLoading: boolean;
  // Which challenge bots have seen the request, keyed by bot id. Null until a verify attempt answers.
  friendRequestsReceived: Record<
    FriendChallengeBotResponseDto["id"],
    boolean
  > | null;
  isInitialized: boolean;
  _hasHydrated: boolean;
}

interface AuthActions {
  openLoginModal: () => void;
  closeLoginModal: () => void;
  getPassphrase: (username: string) => Promise<string>;
  getFriendChallenge: (
    username: LoginRequestDto["robloxUsername"],
  ) => Promise<FriendChallengeBotResponseDto[]>;
  verifyLogin: (
    username: string,
    loginMethod?: LoginRequestDto["loginMethod"],
  ) => Promise<boolean>;
  logout: () => Promise<void>;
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

/**
 * Which challenge bots answered, off a rejected friend-request login. The body is whatever the wire
 * handed back, so each entry is checked rather than trusted — a malformed one just leaves the ticks
 * unset instead of throwing inside the catch and burying the login error.
 */
function readBotAnswers(
  error: unknown,
): Record<FriendChallengeBotResponseDto["id"], boolean> | null {
  if (!isAxiosError(error)) return null;

  const bots: unknown = error.response?.data?.bots;
  if (!Array.isArray(bots)) return null;

  const answered = bots.filter(
    (bot): bot is { id: string; received: boolean } =>
      typeof bot?.id === "string" && typeof bot?.received === "boolean",
  );
  if (answered.length === 0) return null;

  return Object.fromEntries(answered.map(({ id, received }) => [id, received]));
}

export const useAuthStore = create<AuthState & AuthActions>()(
  subscribeWithSelector(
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
        friendChallengeBots: null,
        isFriendChallengeLoading: false,
        friendRequestsReceived: null,
        isInitialized: false,
        _hasHydrated: false,

        openLoginModal: () => set({ isLoginModalOpen: true }),
        closeLoginModal: () => set({ isLoginModalOpen: false }),

        setUser: (user) => {
          if (user) {
            const robloxUsername = user.robloxUsername;

            // Prefer the stored avatar; fall back to a live fetch only if absent
            if (user.avatarUrl) {
              set({ avatarUrl: user.avatarUrl });
            } else if (user.robloxUserId) {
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
          set({
            user: null,
            isAuthenticated: false,
            passphrase: null,
            friendChallengeBots: null,
            friendRequestsReceived: null,
            siteBalance: 0,
          });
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

        getFriendChallenge: async (username) => {
          set({
            isFriendChallengeLoading: true,
            error: null,
            friendChallengeBots: null,
            friendRequestsReceived: null,
          });
          try {
            const bots = await auth.getFriendChallenge(username);
            set({ friendChallengeBots: bots });
            return bots;
          } catch (error: unknown) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to pick verification bots",
            });
            throw error;
          } finally {
            set({ isFriendChallengeLoading: false });
          }
        },

        verifyLogin: async (username: string, loginMethod) => {
          set({ isLoading: true, error: null });
          try {
            const loginData = await auth.login(username, loginMethod);

            const [balance, appliedCode] = await Promise.all([
              apiService.user.getBalance(),
              apiService.affiliate.getAppliedCode(),
            ]);

            const userData = loginData.user || {};
            const avatarUrl = userData.avatarUrl ?? undefined;
            const user: AuthUser = {
              id: userData.id,
              robloxUsername: username,
              robloxDisplayName: userData.robloxDisplayName || username,
              robloxUserId: userData.robloxUserId,
              avatarUrl,
              roles: userData.roles || [],
              appliedCode: appliedCode ? appliedCode.code : undefined,
            };
            set({
              user,
              siteBalance: balance.toNumber(),
              isAuthenticated: true,
              passphrase: null,
              friendChallengeBots: null,
              friendRequestsReceived: null,
              avatarUrl,
            });

            // Fall back to a live Roblox fetch only when no avatar is stored yet
            if (!avatarUrl && user.robloxUserId) {
              const fetched = await fetchRobloxAvatar(user.robloxUserId);
              set({ avatarUrl: fetched });
            }
            return true;
          } catch (error: unknown) {
            set({
              error:
                error instanceof Error
                  ? error.message
                  : "Login verification failed",
              isAuthenticated: false,
              friendRequestsReceived: readBotAnswers(error),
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
            useTradeStore.getState().clearActiveTrade();
            getQueryClient().removeQueries({ queryKey: ["user-inventory"] });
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
              useTradeStore.getState().clearActiveTrade();
              getQueryClient().removeQueries({ queryKey: ["user-inventory"] });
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
  ),
);

const unsub = useAuthStore.persist.onFinishHydration(() => {
  useAuthStore.setState({ _hasHydrated: true });
  unsub();
});

if (useAuthStore.persist.hasHydrated()) {
  useAuthStore.setState({ _hasHydrated: true });
}
