import { Tab, Tabs } from '@nextui-org/react';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';

const TradeTabs = () => {
  return (
    <Tabs
      aria-label="Options"
      className="w-full "
      classNames={{
        base: 'w-full max-h-[68px] h-full !p-4 bg-dark',
        tabList: 'w-full h-full min-h-7 bg-inputColor !py-2 gap-0 rounded-md',
        panel: 'p-0 h-full',
        tab: 'w-full h-full min-h-7 p-1',
        cursor: 'bg-btn-grad rounded !text-white',
        tabContent:
          'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium font-rubik leading-tight',
      }}
      size="lg"
    >
      <Tab key="you-offer" title="You Offer">
        <SendTrade />
      </Tab>
      <Tab key="you-receive" title="You Receive">
        <ReceiveTrade />
      </Tab>
    </Tabs>
  );
};

export default TradeTabs;
