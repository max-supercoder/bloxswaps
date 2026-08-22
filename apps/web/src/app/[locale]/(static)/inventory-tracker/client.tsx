"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  type Icon,
  MagnifyingGlassIcon,
  StarIcon,
  UserCircleIcon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import LeaderboardPanel from "./_components/LeaderboardPanel";
import LookupPanel from "./_components/LookupPanel";
import type { ProfileIdentity } from "./_components/ProfileHeaderCard";
import YourProfilePanel from "./_components/YourProfilePanel";

const TABS = [
  { key: "lookup", titleKey: "TABS.LOOKUP", Icon: MagnifyingGlassIcon },
  { key: "profile", titleKey: "TABS.PROFILE", Icon: UserCircleIcon },
  { key: "leaderboard", titleKey: "TABS.LEADERBOARD", Icon: StarIcon },
] as const satisfies readonly { key: string; titleKey: string; Icon: Icon }[];

type Tab = (typeof TABS)[number]["key"];

const TAB_KEYS = new Set<string>(TABS.map((tab) => tab.key));

function isTab(value: string): value is Tab {
  return TAB_KEYS.has(value);
}

function TrackerContent({ items }: { items: ValueSheetItemResponseDto[] }) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER");
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [lookedUpUser, setLookedUpUser] = useState<ProfileIdentity | null>(
    null,
  );

  const tabParam = searchParams.get("tab");
  const activeTab: Tab = tabParam && isTab(tabParam) ? tabParam : "lookup";

  function changeTab(key: Tab) {
    if (key === activeTab) return;

    const params = new URLSearchParams(searchParams.toString());
    if (key === "lookup") params.delete("tab");
    else params.set("tab", key);

    const query = params.toString();
    router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
      scroll: false,
    });
  }

  function openProfile(identity: ProfileIdentity) {
    setLookedUpUser(identity);
    changeTab("lookup");
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-24 sm:px-6">
      <nav
        aria-label={t("TABS_ARIA")}
        className="flex gap-1 overflow-x-auto border-b border-border scrollbar-none"
      >
        {TABS.map(({ key, titleKey, Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 shrink-0 items-center gap-1.5 px-2 py-3 text-xs font-medium transition-colors sm:gap-2 sm:px-3 sm:text-sm",
                isActive ? "text-white" : "text-white/45 hover:text-white/80",
              )}
              type="button"
              onClick={() => changeTab(key)}
            >
              <Icon
                aria-hidden
                className={cn(
                  key === "leaderboard" && "text-[#e8b931]",
                  key !== "leaderboard" && isActive && "text-accent",
                  key !== "leaderboard" && !isActive && "text-white/40",
                )}
                size={16}
                weight={key === "leaderboard" ? "fill" : "regular"}
              />
              <span className="whitespace-nowrap">{t(titleKey)}</span>
              {isActive && (
                <motion.span
                  aria-hidden
                  className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-accent shadow-[0_-4px_20px_4px_rgba(234,56,77,0.45)]"
                  layoutId="tracker-active-tab"
                  transition={{ duration: 0.18, ease: "easeOut" }}
                />
              )}
            </button>
          );
        })}
      </nav>

      <main className="min-w-0 pt-10">
        {activeTab === "lookup" && (
          <LookupPanel
            items={items}
            selectedUser={lookedUpUser}
            onOpenLeaderboard={() => {
              setLookedUpUser(null);
              changeTab("leaderboard");
            }}
            onSelectUser={setLookedUpUser}
          />
        )}
        {activeTab === "profile" && <YourProfilePanel />}
        {activeTab === "leaderboard" && (
          <LeaderboardPanel onOpenProfile={openProfile} />
        )}
      </main>
    </div>
  );
}

export default function InventoryTrackerClient({
  items,
}: {
  items: ValueSheetItemResponseDto[];
}) {
  return (
    <Suspense>
      <TrackerContent items={items} />
    </Suspense>
  );
}
