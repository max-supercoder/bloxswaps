"use client";

import { useFeedStore } from "@botops/src/stores/feed";
import { usePreferencesStore } from "@botops/src/stores/preferences";
import type { ReactNode } from "react";
import { useEffect } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const density = usePreferencesStore((state) => state.density);
  const contrast = usePreferencesStore((state) => state.contrast);
  const statusMode = usePreferencesStore((state) => state.statusMode);
  const tick = useFeedStore((state) => state.tick);

  // One owner for the whole console: every age, elapsed time and staleness counter on screen is
  // measured against the feed clock this advances, and it freezes when the feed stops being live.
  useEffect(() => {
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [tick]);

  // Stamped on the document root rather than the shell: HeroUI dialogs and the command palette
  // portal to document.body, so a scope on this div would leave every overlay at the defaults.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.contrast = contrast;
    root.dataset.density = density;
    root.dataset.mode = statusMode;
  }, [contrast, density, statusMode]);

  return <div className="flex min-h-screen">{children}</div>;
}
