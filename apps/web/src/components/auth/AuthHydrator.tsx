'use client';

import type { InitialAuthUser } from '@web/src/@types/auth';
import { useAuthStore } from '@web/src/stores/auth';
import { Decimal } from 'decimal.js';
import { useEffect } from 'react';

export function AuthHydrator({ user }: { user: InitialAuthUser | null }) {
  const { setUser, clearUser, setInitialized, setLoading } = useAuthStore();

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        // Avoid showing skeleton if server provided a user
        if (!user) setLoading(true);
        if (user) {
          setUser({
            id: user.id,
            robloxUsername: user.robloxUsername,
            robloxDisplayName: user.robloxDisplayName,
            robloxUserId: user.robloxUserId,
            roles: user.roles || [],
            siteBalance: user.siteBalance,
            appliedCode: user.appliedCode ?? null,
          });
        } else {
          clearUser();
        }
      } finally {
        if (!cancelled) {
          setInitialized(true);
          setLoading(false);
        }
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [user, setUser, clearUser, setInitialized, setLoading]);

  return null;
}

export default AuthHydrator;
