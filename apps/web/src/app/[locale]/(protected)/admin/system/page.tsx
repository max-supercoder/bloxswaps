"use client";

import type { Role } from "@bloxswaps/database";
import { useAuthStore } from "@web/src/stores/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { SYSTEM_TAB_ITEMS } from "../_components/constants";
import InventoryRequestsManagement from "../_components/content/system/InventoryRequestsManagement";
import ItemGroupManagement from "../_components/content/system/ItemGroupManagement";
import PriceManagement from "../_components/content/system/PriceManagement";
import TradingManagement from "../_components/content/system/TradingManagement";
import { filterByRoles } from "../_components/permissions";
import { adminRoute } from "../_components/routes";
import TabNavigation from "../_components/TabNavigation";
import { SystemTab } from "../_components/types";

export default function SystemPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const userRoles = (user?.roles || []) as Role[];
  const tabs = useMemo(
    () => filterByRoles(SYSTEM_TAB_ITEMS, userRoles),
    [userRoles],
  );

  const requestedTab =
    (searchParams.get("tab") as SystemTab) || SystemTab.PRICES;
  const activeTab =
    tabs.find((tab) => tab.key === requestedTab)?.key ||
    tabs[0]?.key ||
    requestedTab;

  const handleTabChange = (tab: string) => {
    router.push(adminRoute(`/admin/system?tab=${tab}`));
  };

  return (
    <>
      <TabNavigation
        ariaLabel="System options"
        disabledKeys={tabs.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeTab}
        tabs={tabs}
        onSelectionChange={handleTabChange}
      />

      {activeTab === SystemTab.TRADING && (
        <div className="space-y-6">
          <TradingManagement />
          <InventoryRequestsManagement />
        </div>
      )}

      {activeTab === SystemTab.PRICES && <PriceManagement />}

      {activeTab === SystemTab.GROUPS && <ItemGroupManagement />}
    </>
  );
}
