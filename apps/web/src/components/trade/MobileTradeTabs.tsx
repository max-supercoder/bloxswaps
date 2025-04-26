import { Button } from '@heroui/react';
import ReceiveTrade from '@web/src/components/trade/grids/ReceiveTrade';
import SendTrade from '@web/src/components/trade/grids/SendTrade';
import { InventoryViewMode } from '@web/src/hooks/useSendInventorySync';
import { useInventoryStore } from '@web/src/stores/inventory';
import React, { Key, memo, useEffect, useMemo, useRef, useState } from 'react';

const MobileTradeTabs = () => {
  const [selectedTab, setSelectedTab] = useState<Key>('you-offer');
  const { setSendTradeActiveTab, sendTradeActiveTab } = useInventoryStore();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleTabChange = (tab: Key) => {
    setSelectedTab(tab);
  };

  const handleViewChange = (view: InventoryViewMode) => {
    setSendTradeActiveTab(view);
  };

  useEffect(() => {
    if (scrollContainerRef.current) {
      const containerWidth = scrollContainerRef.current.offsetWidth;
      const scrollPosition = selectedTab === 'you-offer' ? 0 : containerWidth;
      scrollContainerRef.current.scrollTo({
        left: scrollPosition,
        behavior: 'smooth',
      });
    }
  }, [selectedTab]);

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
            className="absolute h-8 w-[calc(50%-0.5rem)] bg-btn-grad rounded-md z-0 left-2"
            style={{
              transform: `translateX(${selectedTab === 'you-offer' ? '0' : '100%'})`,
            }}
          />
          <Button
            disableAnimation
            disableRipple
            className={`w-full ${buttonStyles.offer}`}
            size="sm"
            variant="light"
            onPress={() => handleTabChange('you-offer')}
          >
            Your Offer
          </Button>
          <Button
            disableAnimation
            disableRipple
            className={`w-full ${buttonStyles.receive}`}
            size="sm"
            variant="light"
            onPress={() => handleTabChange('you-receive')}
          >
            You Receive
          </Button>
        </div>
      </div>

      {React.createElement(selectedTab === 'you-offer' ? SendTrade : ReceiveTrade, {
        activeTab: sendTradeActiveTab,
        isRight: selectedTab === 'you-receive',
        tabs: ['My skins', 'All skins'],
        onTabChange: (index: number) => {
          handleViewChange(index);
        },
      })}

      <div
        ref={scrollContainerRef}
        className="relative flex flex-row overflow-hidden flex-1 scroll-snap-x scroll-snap-mandatory scroll-smooth"
      >
        <div className="w-full flex-shrink-0 scroll-snap-align-start">
          <SendTrade />
        </div>
        <div className="w-full flex-shrink-0 scroll-snap-align-start">
          <ReceiveTrade />
        </div>
      </div>
    </div>
  );
};

export default memo(MobileTradeTabs);
