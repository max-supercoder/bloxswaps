"use client";

import { Button, Tab, Tabs } from "@heroui/react";
import {
  ArrowSquareOutIcon,
  ChartBarIcon,
  ChartPieIcon,
  ClockCounterClockwiseIcon,
  GearIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { useRouter } from "@web/src/i18n/navigation";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "framer-motion";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useMemo } from "react";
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

const pageVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", duration: 0.5 },
  },
};

function ProfileContent({ affiliateCode }: { affiliateCode: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useTranslations("PROFILE");
  const isRTL = useIsRTL();
  const { user, avatarUrl } = useAuthStore();

  const activeTab = useMemo(() => {
    const tab = searchParams.get("tab") as ProfileTab | null;
    return tab && PROFILE_TABS.some((t) => t.key === tab) ? tab : "overview";
  }, [searchParams]);

  const handleTabChange = (key: string) => {
    if (key === "overview") {
      router.push({ pathname: "/profile" });
    } else {
      router.push({ pathname: "/profile", query: { tab: key } });
    }
  };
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
              className="rounded-xl border-2 border-[#1A1A1D]/60"
              height={56}
              src={avatarUrl}
              width={56}
            />
          )}
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-white">
                {user?.robloxDisplayName ||
                  user?.robloxUsername ||
                  t("HEADER.TITLE_FALLBACK")}
              </h1>
              <Button
                isIconOnly
                aria-label={t("HEADER.OPEN_ROBLOX_PROFILE_ARIA")}
                as="a"
                className="h-7 w-7 min-w-7 bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20"
                href={robloxProfileUrl}
                rel="noreferrer"
                size="sm"
                target="_blank"
                title={t("HEADER.OPEN_ROBLOX_PROFILE_TITLE")}
                variant="flat"
              >
                <ArrowSquareOutIcon size={14} />
              </Button>
            </div>
            {user?.appliedCode && (
              <p className="text-xs text-gray-400 mt-0.5">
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
            aria-label={t("TAB_ARIA")}
            classNames={{
              base: `w-full${isRTL ? " flex justify-end" : ""}`,
              tabList:
                "bg-[#0A0A0B] p-1 rounded-md gap-2 border border-[#1A1A1D]/30",
              cursor:
                "bg-accent/20 rounded-md shadow-[0_0_10px_rgba(234,56,77,0.2)]",
              tab: "text-gray-300 data-[selected=true]:text-white data-[selected=true]:font-medium py-1.5 px-4 rounded-md transition-all duration-200",
            }}
            color="primary"
            dir="ltr"
            radius="lg"
            selectedKey={activeTab}
            size="sm"
            variant="light"
            onSelectionChange={(key) => handleTabChange(key as string)}
          >
            {(isRTL ? [...PROFILE_TABS].reverse() : PROFILE_TABS).map((tab) => (
              <Tab
                key={tab.key}
                title={
                  <div
                    className={`flex items-center gap-1.5${isRTL ? " flex-row-reverse" : ""}`}
                  >
                    {tab.icon}
                    <span className="hidden sm:inline">{t(tab.titleKey)}</span>
                  </div>
                }
              />
            ))}
          </Tabs>
        </motion.div>

        {/* Tab Content */}
        <motion.div className="will-change-transform" variants={itemVariants}>
          {activeTab === "overview" && <OverviewTab />}
          {activeTab === "transactions" && <TransactionsTab />}
          {activeTab === "trade-history" && <TradeHistoryTab />}
          {activeTab === "affiliate" && (
            <AffiliateTab affiliateCode={affiliateCode} />
          )}
          {activeTab === "settings" && <SettingsTab />}
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function ProfileClient({
  affiliateCode,
}: {
  affiliateCode: string;
}) {
  return (
    <Suspense>
      <ProfileContent affiliateCode={affiliateCode} />
    </Suspense>
  );
}
