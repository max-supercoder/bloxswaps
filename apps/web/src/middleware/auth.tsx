'use client';

import api from '@web/src/lib/api';
import { useAuthStore } from '@web/src/stores/auth';
import { useEffect, useRef, useState } from 'react';
import { renderToast } from '../utils/toast/renderError';

export function AuthMiddleware({ children }: { children: React.ReactNode }) {
  const { setUser, clearUser, user: currentUser, setLoading } = useAuthStore();
  const sessionCheckedRef = useRef(false);
  const [isCheckingSession, setIsCheckingSession] = useState(false);

  useEffect(() => {
    setLoading(true);

    if (!sessionCheckedRef.current && !isCheckingSession) {
      checkSession();
    }
  }, []);

  const checkSession = async () => {
    const localUser = localStorage.getItem('bloxswaps-auth');
    if (!localUser) return setLoading(false);
    if (sessionCheckedRef.current || isCheckingSession) return;

    setIsCheckingSession(true);
    sessionCheckedRef.current = true;

    try {
      const response = await api.get('/auth/session');

      const userData = response.data.data?.user || response.data.user;

      if (userData && userData.id) {
        if (userData.robloxUsername && userData.robloxDisplayName && userData.robloxUserId) {
          setUser({
            id: userData.id,
            robloxUsername: userData.robloxUsername,
            robloxDisplayName: userData.robloxDisplayName,
            robloxUserId: userData.robloxUserId,
            siteBalance: userData.siteBalance || 0,
            roles: userData.roles || [],
          });
        } else if (currentUser && currentUser.robloxUsername) {
          setUser({
            id: userData.id,
            robloxUsername: currentUser.robloxUsername,
            robloxDisplayName: currentUser.robloxDisplayName,
            robloxUserId: currentUser.robloxUserId,
            siteBalance: currentUser.siteBalance || 0,
            roles: userData.roles || currentUser.roles || [],
          });
        } else {
          setUser({
            id: userData.id,
            robloxUsername: userData.id,
            robloxDisplayName: userData.id,
            robloxUserId: userData.robloxUserId,
            roles: userData.roles || [],
            siteBalance: userData.siteBalance || 0,
          });
        }
      } else {
        clearUser();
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
