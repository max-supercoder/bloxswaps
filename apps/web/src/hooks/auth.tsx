/* eslint-disable @typescript-eslint/no-empty-function */
import { usePathname } from '@web/src/i18n/routing';
import renderErrors from '@web/src/utls/toast/renderError';
import { deleteCookie, getCookie, setCookie } from 'cookies-next';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { trpc } from '../lib/trpc';

interface CurrentUser {
  robloxId: string | null;
  rank: string;
  robloxName: string | null;
  avatar: string | null;
  name: string;
  id: string;
  robloxRank: string | null;
  balance: number;
  bannedOnRoblox: boolean;
}

type AuthContextType = {
  currentUser?: CurrentUser | null;
  isLoggedIn: number;
  setLoggedIn: (loggedIn: number) => void;
  refreshAuthContext: () => void;
  handleGetCurrentUser?: () => void;
};

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: -1,
  setLoggedIn: () => {},
  refreshAuthContext: () => {},
});

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [isLoggedIn, setIsLoggedIn] = useState<number>(-1);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const path = usePathname();

  const bloxswapsCookie = getCookie('bloxswaps');

  useEffect(() => {
    if (!bloxswapsCookie) {
      setIsLoggedIn(0);
    }
  }, [bloxswapsCookie]);

  const { isLoading } = trpc.user.getCurrentUser.useQuery(undefined, {
    retry: false,
    enabled: !!bloxswapsCookie && path.split('/').pop() !== 'login-redirect',
    onError: (err) => {
      renderErrors('Error fetching user', err.message);
      setIsLoggedIn(0);
      setCurrentUser(null);
      deleteCookie('bloxswaps');
    },
    onSuccess: (data) => {
      const bloxswaps = getCookie('bloxswaps');
      const json = JSON.parse(bloxswaps?.toString() ?? '{}');
      setCookie('bloxswaps', { ...json, user: data }, { maxAge: 2592000 });
      setCurrentUser(data);
      setIsLoggedIn(1);
    },
  });

  const setLoggedIn = (value: number) => {
    setIsLoggedIn(value);
  };

  const refreshAuthContext = () => {
    const bloxswaps = getCookie('bloxswaps');
    if (bloxswaps) {
      const json: any = JSON.parse(bloxswaps.toString());
      setCurrentUser(json.user);
      setIsLoggedIn(1);
    } else {
      setIsLoggedIn(0);
      setCurrentUser(null);
    }
  };

  useEffect(() => {
    if (isLoading && bloxswapsCookie) {
      setIsLoggedIn(-1);
    }
  }, [isLoading, bloxswapsCookie]);

  useEffect(() => {
    if (isLoggedIn === 0) {
      setCurrentUser(null);
      deleteCookie('bloxswaps');
    } else if (isLoggedIn === 1) {
      refreshAuthContext();
    }
  }, [isLoggedIn]);

  const contextValue: AuthContextType = useMemo(
    () => ({
      isLoggedIn,
      setLoggedIn,
      currentUser,
      refreshAuthContext,
    }),
    [isLoggedIn, currentUser]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within a AuthProvider');
  }
  return context;
};

export default AuthContext;
