"use client";

import { Tabs } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ChartBarIcon,
  ChartPieIcon,
  ClockCounterClockwiseIcon,
  GearIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "motion/react";
import type { Route } from "next";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useCallback, useMemo } from "react";
import AffiliateTab from "./_components/AffiliateTab";
import OverviewTab from "./_components/OverviewTab";
import SettingsTab from "./_components/SettingsTab";
import TradeHistoryTab from "./_components/TradeHistoryTab";
import TransactionsTab from "./_components/TransactionsTab";

const PROFILE_TABS = [
  {
    key: "overview",
    titleKey: "TABS.OVERVIEW",
    icon: <ChartPieIcon size={16} weight="duotone" />,
  },
  {
    key: "transactions",
    titleKey: "TABS.TRANSACTIONS",
    icon: <ClockCounterClockwiseIcon size={16} weight="duotone" />,
  },
  {
    key: "trade-history",
    titleKey: "TABS.TRADE_HISTORY",
    icon: <ChartBarIcon size={16} weight="duotone" />,
  },
  {
    key: "affiliate",
    titleKey: "TABS.AFFILIATE",
    icon: <UsersIcon size={16} weight="duotone" />,
  },
  {
    key: "settings",
    titleKey: "TABS.SETTINGS",
    icon: <GearIcon size={16} weight="duotone" />,
  },
] as const;

type ProfileTab = (typeof PROFILE_TABS)[number]["key"];

const PROFILE_TAB_KEYS = new Set<string>(PROFILE_TABS.map((t) => t.key));

function isProfileTab(value: string): value is ProfileTab {
  return PROFILE_TAB_KEYS.has(value);
}

function renderProfileTabContent(tab: ProfileTab, affiliateCode: string) {
  switch (tab) {
    case "overview":
      return <OverviewTab />;
    case "transactions":
      return <TransactionsTab />;
    case "trade-history":
      return <TradeHistoryTab />;
    case "affiliate":
      return <AffiliateTab affiliateCode={affiliateCode} />;
    case "settings":
      return <SettingsTab />;
    default:
      return null;
  }
}

const pageVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.05,
    },
  },
} as const;

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
} as const;

function ProfileContent({
  affiliateCode,
  initialTab,
}: {
  affiliateCode: string;
  initialTab: ProfileTab;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("PROFILE");
  const isRTL = useIsRTL();
  const { user, avatarUrl } = useAuthStore();
  const renderedTabs = useMemo(
    () => (isRTL ? [...PROFILE_TABS].reverse() : PROFILE_TABS),
    [isRTL],
  );

  const activeTab = useMemo(() => {
    const tab = searchParams.get("tab");
    return tab && isProfileTab(tab) ? tab : initialTab;
  }, [initialTab, searchParams]);

  const handleTabChange = useCallback(
    (key: string) => {
      if (!isProfileTab(key) || key === activeTab) return;

      const params = new URLSearchParams(searchParams.toString());

      if (key === "overview") {
        params.delete("tab");
      } else {
        params.set("tab", key);
      }

      const query = params.toString();
      const target = (query ? `${pathname}?${query}` : pathname) as Route;
      router.replace(target, {
        scroll: false,
      });
    },
    [activeTab, pathname, router, searchParams],
  );

  const robloxProfileUrl = useMemo(() => {
    if (user?.robloxUserId) {
      return `https://www.roblox.com/users/${user.robloxUserId}/profile`;
    }
    return "https://www.roblox.com/my/profile";
  }, [user?.robloxUserId]);

  return (
    <div className="w-full min-h-screen mx-auto px-3 sm:px-6 py-8 mt-10">
      <motion.div
        animate="show"
        className="flex flex-col gap-5 w-full max-w-5xl mx-auto will-change-[opacity]"
        initial="hidden"
        variants={pageVariants}
      >
        {/* User Header */}
        <motion.div
          className="flex items-center gap-4 mb-1 will-change-transform"
          variants={itemVariants}
        >
          {avatarUrl && (
            <Image
              alt={user?.robloxDisplayName || t("HEADER.AVATAR_ALT")}
              className="rounded-xl border-2 border-border"
              height={56}
              src={avatarUrl}
              width={56}
            />
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-foreground">
                {user?.robloxDisplayName ||
                  user?.robloxUsername ||
                  t("HEADER.TITLE_FALLBACK")}
              </h1>
              <a
                aria-label={t("HEADER.OPEN_ROBLOX_PROFILE_ARIA")}
                className="inline-flex items-center justify-center h-7 w-7 min-w-7 rounded-md bg-accent/10 border border-accent/30 text-accent hover:bg-accent-soft-hover transition-colors"
                href={robloxProfileUrl}
                rel="noreferrer"
                target="_blank"
                title={t("HEADER.OPEN_ROBLOX_PROFILE_TITLE")}
              >
                <ArrowSquareOutIcon size={14} />
              </a>
            </div>
            {user?.appliedCode && (
              <p className="text-xs text-foreground/60 mt-0.5">
                {t("HEADER.APPLIED_CODE_LABEL")}{" "}
                <span className="text-accent font-medium">
                  {user.appliedCode}
                </span>
              </p>
            )}
          </div>
        </motion.div>

        {/* Tab Navigation */}
        <motion.div className="will-change-transform" variants={itemVariants}>
          <Tabs
            className={`w-full${isRTL ? " flex justify-end" : ""}`}
            dir="ltr"
            selectedKey={activeTab}
            variant="secondary"
            onSelectionChange={(key) => handleTabChange(key as string)}
          >
            <Tabs.ListContainer className="rounded-md border-none p-1">
              <Tabs.List
                aria-label={t("TAB_ARIA")}
                className="flex w-full gap-2"
              >
                {renderedTabs.map((tab) => (
                  <Tabs.Tab
                    key={tab.key}
                    className="relative -mb-px rounded-none border-b-2 border-transparent px-4 py-1.5 text-sm text-foreground/70 transition-[color,border-color,opacity] duration-200 data-[selected=true]:border-accent data-[selected=true]:font-medium data-[selected=true]:text-foreground"
                    id={tab.key}
                  >
                    <div
                      className={`flex items-center gap-1.5${isRTL ? " flex-row-reverse" : ""}`}
                    >
                      {tab.icon}
                      <span className="hidden sm:inline">
                        {t(tab.titleKey)}
                      </span>
                    </div>
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Tabs.ListContainer>
            {renderedTabs.map((tab) => (
              <Tabs.Panel key={tab.key} className="pt-5" id={tab.key}>
                {renderProfileTabContent(tab.key, affiliateCode)}
              </Tabs.Panel>
            ))}
          </Tabs>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function ProfileClient({
  affiliateCode,
  initialTab,
}: {
  affiliateCode: string;
  initialTab: ProfileTab;
}) {
  return (
    <Suspense>
      <ProfileContent affiliateCode={affiliateCode} initialTab={initialTab} />
    </Suspense>
  );
}
