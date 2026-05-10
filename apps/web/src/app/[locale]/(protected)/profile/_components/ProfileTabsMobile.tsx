"use client";

import { cn, ScrollShadow } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { PROFILE_TABS, type ProfileTab } from "./ProfileSidebar";

type ProfileTabsMobileProps = {
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
};

/**
 * Horizontal tab strip used in place of a sidebar at narrow viewports.
 * Always-visible active state matches the "Trust is the visual job"
 * principle: users see where they are without an extra tap.
 */
export default function ProfileTabsMobile({
  activeTab,
  onTabChange,
}: ProfileTabsMobileProps) {
  const t = useTranslations("PROFILE");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLButtonElement>(
      `[data-tab="${activeTab}"]`,
    );
    active?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeTab]);

  return (
    <ScrollShadow
      className="md:hidden border-b border-border"
      hideScrollBar
      orientation="horizontal"
      ref={containerRef}
      size={20}
    >
      <nav
        aria-label={t("SIDEBAR.NAV_ARIA")}
        className="flex w-max items-stretch gap-1 px-1"
      >
        {PROFILE_TABS.map(({ key, titleKey, Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              aria-current={isActive ? "page" : undefined}
              data-tab={key}
              className={cn(
                "relative flex min-h-[44px] shrink-0 items-center gap-2 px-3 py-2 text-sm transition-colors",
                isActive
                  ? "text-foreground"
                  : "text-muted hover:text-foreground",
              )}
              onClick={() => onTabChange(key)}
            >
              <Icon
                aria-hidden
                className={isActive ? "text-accent" : "text-muted"}
                size={18}
                weight="duotone"
              />
              <span className="whitespace-nowrap">{t(titleKey)}</span>
              {isActive && (
                <span
                  aria-hidden
                  className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-accent"
                />
              )}
            </button>
          );
        })}
      </nav>
    </ScrollShadow>
  );
}
