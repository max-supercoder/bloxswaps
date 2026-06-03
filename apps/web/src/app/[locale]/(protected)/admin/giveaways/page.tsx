"use client";

import type { Role } from "@bloxswaps/database";
import { useAuthStore } from "@web/src/stores/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { GIVEAWAY_TAB_ITEMS } from "../_components/constants";
import CreateGiveaway from "../_components/content/giveaways/CreateGiveaway";
import ManageGiveaways from "../_components/content/giveaways/ManageGiveaways";
import { filterByRoles } from "../_components/permissions";
import TabNavigation from "../_components/TabNavigation";
import { GiveawayTab } from "../_components/types";

export default function GiveawaysPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const userRoles = (user?.roles || []) as Role[];
  const tabs = useMemo(
    () => filterByRoles(GIVEAWAY_TAB_ITEMS, userRoles),
    [userRoles],
  );

  const requestedTab =
    (searchParams.get("tab") as GiveawayTab) || GiveawayTab.CREATE;
  const activeTab =
    tabs.find((tab) => tab.key === requestedTab)?.key ||
    tabs[0]?.key ||
    requestedTab;

  const handleTabChange = (tab: string) => {
    router.push(`/admin/giveaways?tab=${tab}`);
  };

  return (
    <>
      <TabNavigation
        ariaLabel="Giveaway options"
        selectedKey={activeTab}
        tabs={tabs}
        onSelectionChange={handleTabChange}
      />

      {activeTab === GiveawayTab.CREATE && <CreateGiveaway />}
      {activeTab === GiveawayTab.MANAGE && <ManageGiveaways />}
    </>
  );
}
