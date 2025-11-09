"use client";

import type { AuthUser } from "@web/src/@types/auth";
import { useAuthStore } from "@web/src/stores/auth";
import { useEffect } from "react";

export function AuthHydrator({ user }: { user: AuthUser | null }) {
  const { setUser, clearUser, setInitialized } = useAuthStore();

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        if (user) {
          setUser(user);
        } else {
          clearUser();
        }
      } finally {
        if (!cancelled) {
          setInitialized(true);
        }
      }
    }
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [user, setUser, clearUser, setInitialized]);

  return null;
}

export default AuthHydrator;
