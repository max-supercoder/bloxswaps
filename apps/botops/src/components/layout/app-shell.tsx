"use client";

import { useBotStateStream } from "@botops/src/hooks/fleet/useBotStateStream";
import { useFeedStore } from "@botops/src/stores/feed";
import { usePreferencesStore } from "@botops/src/stores/preferences";
import type { ReactNode } from "react";
import { useEffect } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const density = usePreferencesStore((state) => state.density);
  const contrast = usePreferencesStore((state) => state.contrast);
  const statusMode = usePreferencesStore((state) => state.statusMode);
  const tick = useFeedStore((state) => state.tick);

  // One owner, so a screen change does not tear down and re-open the stream
  useBotStateStream();

  // The feed clock every age on screen is measured against — frozen when the feed is not live
  useEffect(() => {
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [tick]);

  // On the document root, not the shell — overlays portal to document.body
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.contrast = contrast;
    root.dataset.density = density;
    root.dataset.mode = statusMode;
  }, [contrast, density, statusMode]);

  return <div className="flex min-h-screen">{children}</div>;
}
