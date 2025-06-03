'use client';

import { addToast } from '@heroui/react';
import { useAuthStore } from '@web/src/stores/auth';
import { deleteCookie } from 'cookies-next';
import { Decimal } from 'decimal.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { hasAuthCookie } from '../app/actions';
import { getSession, getUserBalance } from '../lib/api';

export function AuthMiddleware({ children }: { children: React.ReactNode }) {
  const {
    setUser,
    clearUser,
    user: currentUser,
    isLoading,
    setLoading,
    setInitialized,
    isInitialized,
  } = useAuthStore();
  const sessionCheckedRef = useRef(false);
  const [isCheckingSession, setIsCheckingSession] = useState(false);

  const checkSession = useCallback(async () => {
    console.log('checkSession', {
      sessionCheckedRef: sessionCheckedRef.current,
      isCheckingSession,
      isInitialized,
      currentUser,
      isLoading,
    });
    if (sessionCheckedRef.current || isCheckingSession) return;

    setIsCheckingSession(true);
    sessionCheckedRef.current = true;
    setLoading(true);

    // Store the current user state to determine if we should show error toast
    const hasStoredUser = !!currentUser;
    const hasCookie = await hasAuthCookie();
    console.log('hasCookie', hasCookie);
    console.log('hasStoredUser', hasStoredUser);

    try {
      if (!hasCookie && !hasStoredUser) {
        setLoading(false);
        setInitialized(true);
        clearUser(); // Clear user state if no cookie and no stored user, in case of a previous session and the session expired
        return;
      }

      if (!hasCookie && hasStoredUser) {
        console.log('no cookie but has stored user');
        setLoading(false);
        setInitialized(true);
        clearUser();
        deleteCookie('bloxswaps.sid');
        return;
      }

      console.log('has cookie and has stored user');
      const session = await getSession();

      if (session?.user) {
        // Valid session found - mark it and get user balance
        // markValidSession(); // Will uncomment when import works
        const balance = await getUserBalance();
        const { user } = session;

        const userData = {
          id: user.id || '',
          robloxUsername: user.robloxUsername || user.id || '',
          robloxDisplayName: user.robloxDisplayName || user.robloxUsername || user.id || '',
          robloxUserId: user.robloxUserId || '',
          siteBalance: balance || new Decimal(0),
          roles: user.roles || [],
        };

        setUser(userData);
      } else {
        // No valid session - clear any persisted auth state only if we had a user
        if (hasStoredUser) {
          clearUser();
          deleteCookie('bloxswaps.sid');
        }
      }
    } catch (error) {
      // Session validation failed - clear auth state and show error
      clearUser();
      deleteCookie('bloxswaps.sid');

      // Only show error toast if we had a stored user (indicating session expired)
      if (hasStoredUser) {
        addToast({
          title: 'Session Expired',
          description: 'Your session has expired. Please log in again.',
          color: 'warning',
        });
      }
    } finally {
      setIsCheckingSession(false);
      setLoading(false);
      setInitialized(true);
    }
  }, [
    setUser,
    clearUser,
    currentUser,
    setLoading,
    setInitialized,
    isCheckingSession,
    isInitialized,
    isLoading,
  ]);

  useEffect(() => {
    // Always check session on mount, regardless of stored user state
    // This ensures we validate any persisted auth state against the server
    if (!sessionCheckedRef.current && !isCheckingSession && !isInitialized) {
      checkSession();
    }
  }, [checkSession, isCheckingSession, isInitialized]);

  return children;
}
