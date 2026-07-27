"use client";

import { EASE_BRAND } from "@botops/src/constants/motion";
import { formatSecondsAgo } from "@botops/src/lib/format";
import { useFeedStore } from "@botops/src/stores/feed";
import type { ConnectionState } from "@botops/src/types/connection";
import { cn } from "@heroui/react";
import type { Icon } from "@phosphor-icons/react";
import { LockKeyIcon, PauseIcon, PlugsIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";

interface Banner {
  icon: Icon;
  title: string;
  // Reconnecting spells out how stale the numbers are, so the body is built per render
  body: (staleSeconds: number) => string;
  cta: string | null;
  iconClass: string;
  panelClass: string;
}

// Only the three non-Live states have a banner; Live is the absence of one.
const BANNERS: Record<Exclude<ConnectionState, "live">, Banner> = {
  paused: {
    icon: PauseIcon,
    title: "Feed paused",
    body: () => "You paused the feed. Resume to keep watching the fleet.",
    cta: "Resume",
    iconClass: "text-muted",
    panelClass:
      "border-[color-mix(in_oklab,var(--muted)_38%,var(--border))] from-[color-mix(in_oklab,var(--muted)_10%,var(--overlay))]",
  },
  reconnecting: {
    icon: PlugsIcon,
    title: "Reconnecting to the bot service",
    body: (staleSeconds) =>
      `You're looking at the last state we had, from ${formatSecondsAgo(staleSeconds)}. Actions are held until the socket is back.`,
    cta: null,
    iconClass: "text-warning",
    panelClass:
      "border-[color-mix(in_oklab,var(--warning)_38%,var(--border))] from-[color-mix(in_oklab,var(--warning)_10%,var(--overlay))]",
  },
  expired: {
    icon: LockKeyIcon,
    title: "Session expired",
    body: () =>
      "Your Cloudflare Access session ended, so nothing on this page is updating. Reload to sign back in.",
    cta: "Reload",
    iconClass: "text-danger",
    panelClass:
      "border-[color-mix(in_oklab,var(--danger)_38%,var(--border))] from-[color-mix(in_oklab,var(--danger)_10%,var(--overlay))]",
  },
};

export function ConnectionBanner() {
  const connection = useFeedStore((state) => state.connection);
  const staleSeconds = useFeedStore((state) => state.staleSeconds);
  const setPaused = useFeedStore((state) => state.setPaused);

  if (connection === "live") return null;

  const banner = BANNERS[connection];
  const BannerIcon = banner.icon;
  const runCta = () => {
    if (connection === "paused") {
      setPaused(false);
      return;
    }
    window.location.reload();
  };

  return (
    <motion.output
      animate={{ opacity: 1, y: 0 }}
      aria-live="polite"
      className={cn(
        "mb-[14px] flex items-center gap-[11px] rounded-[8px] border bg-linear-to-r to-overlay px-3.5 py-[11px]",
        banner.panelClass,
      )}
      initial={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.2, ease: EASE_BRAND }}
    >
      <BannerIcon className={cn("flex-none", banner.iconClass)} size={17} />
      <div className="min-w-0">
        <div className="font-bold text-[12px]">{banner.title}</div>
        <p className="mt-0.5 text-[11.5px] text-muted leading-normal">
          {banner.body(staleSeconds)}
        </p>
      </div>
      {banner.cta && (
        <button
          className="ml-auto flex h-[29px] flex-none items-center rounded-[7px] bg-accent px-3.5 font-semibold text-[11.5px] text-accent-foreground shadow-[0_6px_24px_-8px_color-mix(in_oklab,var(--accent)_55%,transparent)] transition-[filter,transform] duration-fast ease-brand hover:brightness-[1.18] active:scale-[0.97]"
          data-btn
          onClick={runCta}
          type="button"
        >
          {banner.cta}
        </button>
      )}
    </motion.output>
  );
}
