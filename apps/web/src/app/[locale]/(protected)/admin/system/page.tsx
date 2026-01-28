'use client';

import { useSearchParams, useRouter } from 'next/navigation';

import TabNavigation from '../_components/TabNavigation';
import { SYSTEM_TAB_ITEMS } from '../_components/constants';
import { SystemTab } from '../_components/types';

import BotManagement from '../_components/content/system/BotManagement';
import PriceManagement from '../_components/content/system/PriceManagement';

export default function SystemPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const activeTab = (searchParams.get('tab') as SystemTab) || SystemTab.PRICES;

  const handleTabChange = (tab: string) => {
    router.push(`/admin/system?tab=${tab}`);
  };

  return (
    <>
      <TabNavigation
        ariaLabel="System options"
        disabledKeys={SYSTEM_TAB_ITEMS.filter((tab) => tab.disabled).map((tab) => tab.key)}
        selectedKey={activeTab}
        tabs={SYSTEM_TAB_ITEMS}
        onSelectionChange={handleTabChange}
      />

      {activeTab === SystemTab.BOT && <BotManagement />}

      {activeTab === SystemTab.PRICES && <PriceManagement />}
    </>
  );
}
