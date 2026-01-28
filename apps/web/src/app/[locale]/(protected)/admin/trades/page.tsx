"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { TRADE_TAB_ITEMS } from "../_components/constants";
import TabNavigation from "../_components/TabNavigation";
import { TradeTab } from "../_components/types";

export default function TradesPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeTab = (searchParams.get("tab") as TradeTab) || TradeTab.RECENT;

  const handleTabChange = (tab: TradeTab) => {
    router.push(`/admin/trades?tab=${tab}`);
  };

  return (
    <>
      <TabNavigation
        ariaLabel="Trade options"
        disabledKeys={TRADE_TAB_ITEMS.map((tab) => tab.key)}
        selectedKey={activeTab}
        tabs={TRADE_TAB_ITEMS}
        onSelectionChange={handleTabChange}
      />

      <div className="text-center p-8">
        <h3 className="text-lg font-bold text-white">Trades</h3>
        <p className="text-gray-500">This section is coming soon.</p>
      </div>
    </>
  );
}
