import { Button } from '@heroui/react';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import { Key, memo, useMemo, useState } from 'react';
import SearchCard from './SearchCard';

const MemoizedSearchCard = memo(SearchCard);
const MemoizedSendTrade = memo(SendTrade);
const MemoizedReceiveTrade = memo(ReceiveTrade);

const TradeTabs = () => {
  const [selectedTab, setSelectedTab] = useState<Key>('you-offer');

  const handleTabChange = (tab: Key) => {
    setSelectedTab(tab);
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
            You Offer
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

      <MemoizedSearchCard
        activeTab={selectedTab === 'you-offer' ? 0 : 1}
        isRight={selectedTab === 'you-receive'}
        tabs={['My skins', 'All skins']}
        onTabChange={(index) => handleTabChange(index === 0 ? 'you-offer' : 'you-receive')}
      />

      <div className="relative flex-1">
        <div className={`absolute inset-0 ${selectedTab === 'you-offer' ? 'block' : 'hidden'}`}>
          <MemoizedSendTrade />
        </div>
        <div className={`absolute inset-0 ${selectedTab === 'you-receive' ? 'block' : 'hidden'}`}>
          <MemoizedReceiveTrade />
        </div>
      </div>
    </div>
  );
};

export default memo(TradeTabs);
