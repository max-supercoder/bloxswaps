import { Button } from '@heroui/react';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import { InventoryViewMode } from '@web/src/hooks/useSendInventorySync';
import { useInventoryStore } from '@web/src/stores/inventory';
import { Key, useMemo, useState } from 'react';
import SearchCard from './SearchCard';

// Use the components directly - React 19 has issues with double memoization
const TradeTabs = () => {
  const [selectedTab, setSelectedTab] = useState<Key>('you-offer');
  const { setSendTradeActiveTab, sendTradeActiveTab } = useInventoryStore();

  const handleTabChange = (tab: Key) => {
    setSelectedTab(tab);
  };

  const handleViewChange = (view: InventoryViewMode) => {
    setSendTradeActiveTab(view);
  };

  const buttonStyles = useMemo(
    () => ({
      offer: selectedTab === 'you-offer' ? 'text-white' : 'text-[#636F9B]',
      receive: selectedTab === 'you-receive' ? 'text-white' : 'text-[#636F9B]',
    }),
    [selectedTab]
  );

  return (
    <div className="w-full h-full flex flex-col gap-0 relative">
      <div className="w-full px-4 mt-2">
        <div className="w-full h-10 rounded-md p-2 flex items-center justify-around relative bg-gray-900">
          <div
            className="absolute h-8 w-[calc(50%-0.5rem)] bg-btn-grad rounded-md transition-all duration-150 ease-in-out z-0 left-2"
            style={{
              transform: `translateX(${selectedTab === 'you-offer' ? '0' : '100%'})`,
            }}
          />
          <Button
            className={`w-full ${buttonStyles.offer}`}
            size="sm"
            variant="light"
            onPress={() => handleTabChange('you-offer')}
          >
            Your Offer
          </Button>
          <Button
            className={`w-full ${buttonStyles.receive}`}
            size="sm"
            variant="light"
            onPress={() => handleTabChange('you-receive')}
          >
            You Receive
          </Button>
        </div>
      </div>

      <SearchCard
        activeTab={sendTradeActiveTab}
        isRight={selectedTab === 'you-receive'}
        tabs={['My skins', 'All skins']}
        onTabChange={(index: number) => {
          handleViewChange(index);
        }}
      />

      <div className="relative flex-1">
        <div className={`absolute inset-0 ${selectedTab === 'you-offer' ? 'block' : 'hidden'}`}>
          <SendTrade />
        </div>
        <div className={`absolute inset-0 ${selectedTab === 'you-receive' ? 'block' : 'hidden'}`}>
          <ReceiveTrade />
        </div>
      </div>
    </div>
  );
};

export default TradeTabs;
