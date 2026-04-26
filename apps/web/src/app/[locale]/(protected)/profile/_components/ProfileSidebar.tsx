"use client";

import { cn } from "@heroui/react";
import {
  ClockCounterClockwiseIcon,
  GearIcon,
  HouseIcon,
  type Icon,
  ReceiptIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";

export const PROFILE_TABS = [
  { key: "overview", titleKey: "TABS.OVERVIEW", Icon: HouseIcon },
  { key: "transactions", titleKey: "TABS.TRANSACTIONS", Icon: ReceiptIcon },
  {
    key: "trade-history",
    titleKey: "TABS.TRADE_HISTORY",
    Icon: ClockCounterClockwiseIcon,
  },
  { key: "affiliate", titleKey: "TABS.AFFILIATE", Icon: UsersThreeIcon },
  { key: "settings", titleKey: "TABS.SETTINGS", Icon: GearIcon },
] as const;

export type ProfileTab = (typeof PROFILE_TABS)[number]["key"];

const PROFILE_TAB_KEYS = new Set<string>(PROFILE_TABS.map((t) => t.key));

export function isProfileTab(value: string): value is ProfileTab {
  return PROFILE_TAB_KEYS.has(value);
}

type ProfileSidebarProps = {
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  className?: string;
  /**
   * Aria-label for the <nav>. Omit when the sidebar renders inside a labeled
   * container (e.g. a Drawer with its own header) — the parent labeling
   * supersedes a duplicate landmark name.
   */
  ariaLabel?: string;
};

export default function ProfileSidebar({
  activeTab,
  onTabChange,
  className,
  ariaLabel,
}: ProfileSidebarProps) {
  const t = useTranslations("PROFILE");

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "flex w-60 shrink-0 flex-col gap-1 rounded-lg border border-border bg-surface/40 p-2",
        className,
      )}
    >
      {PROFILE_TABS.map(({ key, titleKey, Icon }) => (
        <SidebarItem
          key={key}
          Icon={Icon}
          isActive={activeTab === key}
          label={t(titleKey)}
          onClick={() => onTabChange(key)}
        />
      ))}
    </nav>
  );
}

function SidebarItem({
  Icon,
  isActive,
  label,
  onClick,
}: {
  Icon: Icon;
  isActive: boolean;
  label: string;
  onClick: () => void;
}) {
  const isRTL = useIsRTL();

  return (
    <button
      type="button"
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex w-full items-center gap-3 rounded-md px-3 py-3.5 text-sm transition-colors md:py-2.5",
        isActive
          ? "bg-overlay font-medium text-foreground"
          : "text-muted hover:bg-overlay hover:text-foreground",
      )}
      onClick={onClick}
    >
      {isActive && (
        <motion.span
          layoutId="profile-active-bar"
          className={cn(
            "absolute top-1.5 bottom-1.5 w-[3px] rounded-full bg-accent",
            isRTL ? "right-0" : "left-0",
          )}
          transition={{ duration: 0.18, ease: "easeOut" }}
        />
      )}
      <Icon
        className={isActive ? "text-accent" : "text-muted"}
        size={18}
        weight="duotone"
      />
      <span>{label}</span>
    </button>
  );
}
