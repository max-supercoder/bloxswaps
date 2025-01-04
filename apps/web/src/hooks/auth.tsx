/* eslint-disable @typescript-eslint/no-empty-function */
import { usePathname } from '@web/navigation';
import renderErrors from '@web/src/utls/toast/renderError';
import { deleteCookie, getCookie, setCookie } from 'cookies-next';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { trpc } from '../lib/trpc';

interface CurrentUser {
  robloxId: string;
  rank: string;
  robloxName: string;
  avatar: string;
  name: string;
  id: string;
  robloxRank: string;
  balance: number;
  bannedOnRoblox?: boolean;
}

type AuthContextType = {
  currentUser?: CurrentUser | null;
  isLoggedIn: number;
  setLoggedIn: (loggedIn: number) => void;
  refreshAuthContext?: () => void;
  handleGetCurrentUser?: () => void;
};

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: -1,
  setLoggedIn: () => {},
});

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [isLoggedIn, setIsLoggedIn] = useState<number>(-1);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const path = usePathname();
  const setLoggedIn = (value: number) => {
    setIsLoggedIn(value);
  };

  const handleGetCurrentUser = async () => {
    try {
      const bloxswaps = getCookie('bloxswaps');
      const json = JSON.parse(bloxswaps?.toString() ?? '{}');
      const { data: loggedInUser, isError, isLoading } = trpc.user.getCurrentUser.useQuery();

      if (isError) {
        renderErrors('Error fetching user', 'Something went wrong while fetching user');
        setLoggedIn(0);
        return;
      }

      if (isLoading) {
        setLoggedIn(-1);
      }

      setCookie('bloxswaps', { ...json, user: loggedInUser }, { maxAge: 2592000 });
    } catch (err) {
      renderErrors('Error fetching user', 'Something went wrong while fetching user');
      setLoggedIn(0);
    }
    refreshAuthContext();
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
    if (path.split('/').pop() === 'login-redirect') {
      return;
    }
    handleGetCurrentUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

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
      handleGetCurrentUser,
      // eslint-disable-next-line react-hooks/exhaustive-deps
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
