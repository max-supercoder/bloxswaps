"use client";

import { motion } from "motion/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import AffiliateTab from "./_components/AffiliateTab";
import OverviewTab from "./_components/OverviewTab";
import ProfileSidebar, {
  isProfileTab,
  type ProfileTab,
} from "./_components/ProfileSidebar";
import ProfileTabsMobile from "./_components/ProfileTabsMobile";
import SettingsTab from "./_components/SettingsTab";
import TradeHistoryTab from "./_components/TradeHistoryTab";
import TransactionsTab from "./_components/TransactionsTab";

export type { ProfileTab } from "./_components/ProfileSidebar";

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

  const tabParam = searchParams.get("tab");
  const activeTab: ProfileTab =
    tabParam && isProfileTab(tabParam) ? tabParam : initialTab;

  function handleTabChange(key: ProfileTab) {
    if (key === activeTab) return;

    const params = new URLSearchParams(searchParams.toString());
    if (key === "overview") {
      params.delete("tab");
    } else {
      params.set("tab", key);
    }

    const query = params.toString();
    const target = (query ? `${pathname}?${query}` : pathname) as Route;
    router.replace(target, { scroll: false });
  }

  return (
    <div className="w-full min-h-screen px-4 md:px-8 sm:px-16 xl:px-56 2xl:px-72 py-8 mt-10">
      <motion.div
        animate="show"
        className="flex flex-col gap-5 w-full will-change-[opacity]"
        initial="hidden"
        variants={pageVariants}
      >
        {/* Mobile nav strip (hidden on md+) */}
        <ProfileTabsMobile
          activeTab={activeTab}
          onTabChange={handleTabChange}
        />

        {/* Sidebar + Content */}
        <motion.div
          className="flex flex-col gap-4 md:flex-row md:gap-6 will-change-transform"
          variants={itemVariants}
        >
          <aside className="hidden md:block">
            {/* top-24 = global header height + breathing room. Promote to a CSS variable
                if a third sticky region is added that needs the same offset. */}
            <div className="sticky top-24">
              <ProfileSidebar
                activeTab={activeTab}
                ariaLabel={t("SIDEBAR.NAV_ARIA")}
                onTabChange={handleTabChange}
              />
            </div>
          </aside>

          <main className="min-w-0 flex-1">
            {renderProfileTabContent(activeTab, affiliateCode)}
          </main>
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
