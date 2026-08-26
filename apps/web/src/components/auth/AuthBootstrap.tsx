"use client";

import { useEffect, useRef } from "react";
import type { AuthUser } from "../../@types/auth";
import { useAuthStore } from "../../stores/auth";

interface AuthBootstrapProps {
  user: AuthUser | null;
}

/**
 * Seeds the store with the user the server resolved from the refresh cookie, so a dynamic route
 * shows who is logged in without waiting on the client's own refresh. Identity only — the token
 * stays out of the server payload and is fetched by the header's initializeUser().
 */
export function AuthBootstrap({ user }: AuthBootstrapProps) {
  const seeded = useRef(false);

  useEffect(() => {
    // Runs once: a later client login or logout owns the store from then on
    if (seeded.current || !user) return;
    seeded.current = true;
    useAuthStore.getState().setUser(user);
  }, [user]);

  return null;
}
