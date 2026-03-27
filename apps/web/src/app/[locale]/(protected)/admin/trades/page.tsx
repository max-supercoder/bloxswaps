"use client";

import type { Role } from "@bloxswaps/database";
import { useOverlayState } from "@heroui/react";
import { useAdminStore } from "@web/src/stores/admin";
import { useAuthStore } from "@web/src/stores/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { TRADE_TAB_ITEMS } from "../_components/constants";
import SearchTradeById from "../_components/content/trades/SearchTradeById";
import UserTrades from "../_components/content/trades/UserTrades";
import NoUserSelected from "../_components/content/users/NoUserSelected";
import UserSearchModal from "../_components/content/users/UserSearchModal";
import UserSelectionBar from "../_components/content/users/UserSelectionBar";
import { filterByRoles } from "../_components/permissions";
import TabNavigation from "../_components/TabNavigation";
import { TradeTab } from "../_components/types";

export default function TradesPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isOpen, setOpen } = useOverlayState();
  const { selectedUser } = useAdminStore();
  const { user } = useAuthStore();
  const userRoles = (user?.roles || []) as Role[];
  const tabs = useMemo(
    () => filterByRoles(TRADE_TAB_ITEMS, userRoles),
    [userRoles],
  );

  const requestedTab = (searchParams.get("tab") as TradeTab) || TradeTab.USER;
  const activeTab =
    tabs.find((tab) => tab.key === requestedTab)?.key ||
    tabs[0]?.key ||
    requestedTab;

  const handleTabChange = (tab: string) => {
    router.push(`/admin/trades?tab=${tab}`);
  };

  return (
    <>
      <UserSelectionBar onOpenSearch={() => setOpen(true)} />

      <TabNavigation
        ariaLabel="Trade options"
        disabledKeys={tabs.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeTab}
        tabs={tabs}
        onSelectionChange={handleTabChange}
      />

      {activeTab === TradeTab.RECENT && (
        <div className="text-center p-8">
          <h3 className="text-lg font-bold text-white">Recent Trades</h3>
          <p className="text-gray-500">This feature is coming soon.</p>
        </div>
      )}

      {activeTab === TradeTab.USER &&
        (selectedUser ? (
          <UserTrades />
        ) : (
          <NoUserSelected
            message="Select a user to view their trades"
            onOpenSearch={() => setOpen(true)}
          />
        ))}

      {activeTab === TradeTab.SEARCH && <SearchTradeById />}

      <UserSearchModal isOpen={isOpen} onOpenChange={setOpen} />
    </>
  );
}
