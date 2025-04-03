'use client';

import { useAuthStore } from '@web/src/stores/auth';
import { useEffect, useRef, useState } from 'react';
import { getSession } from '../lib/api';
import { renderToast } from '../utils/toast/renderError';

export function AuthMiddleware({ children }: { children: React.ReactNode }) {
  const { setUser, clearUser, user: currentUser, setLoading } = useAuthStore();
  const sessionCheckedRef = useRef(false);
  const userSetRef = useRef(false);
  const [isCheckingSession, setIsCheckingSession] = useState(false);

  useEffect(() => {
    if (currentUser?.robloxUserId) {
      setLoading(false);
      return;
    }

    setLoading(true);

    if (!sessionCheckedRef.current && !isCheckingSession) {
      checkSession();
    }
  }, []);

  const checkSession = async () => {
    const localUser = localStorage.getItem('bloxswaps-auth');
    if (!localUser) {
      setLoading(false);
      return;
    }

    if (sessionCheckedRef.current || isCheckingSession) return;

    setIsCheckingSession(true);
    sessionCheckedRef.current = true;

    try {
      const session = await getSession();

      if (session?.user) {
        const { user } = session;

        if (userSetRef.current) {
          setLoading(false);
          return;
        }

        userSetRef.current = true;

        const userData = {
          id: user.id || currentUser?.id || '',
          robloxUsername: user.robloxUsername || currentUser?.robloxUsername || user.id || '',
          robloxDisplayName:
            user.robloxDisplayName || currentUser?.robloxDisplayName || user.id || '',
          robloxUserId: user.robloxUserId || currentUser?.robloxUserId || '',
          siteBalance: user.siteBalance || currentUser?.siteBalance || 0,
          roles: user.roles || currentUser?.roles || [],
        };

        setUser(userData);
      } else {
        clearUser();
        setLoading(false);
      }
    } catch (error) {
      clearUser();
      renderToast(
        'Authentication Error',
        'Unable to verify your session. Please try logging in again.',
        'error'
      );
    } finally {
      setIsCheckingSession(false);
      setTimeout(() => {
        setLoading(false);
      }, 300);
    }
  };

  return children;
}
