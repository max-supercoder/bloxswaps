import { Selection, Tab, Tabs } from '@nextui-org/react';
import { memo } from 'react';

interface TradeTabsProps {
  activeTab: Selection;
  onTabChange: (key: Selection) => void;
  onTabHover: (key: string) => void;
}

const TradeTabs = memo(function TradeTabs({ activeTab, onTabChange, onTabHover }: TradeTabsProps) {
  const handleSelectionChange = (key: string | number) => {
    onTabChange(new Set([key.toString()]));
  };

  return (
    <Tabs
      disableAnimation
      aria-label="Trade options"
      className="w-full"
      classNames={{
        base: 'w-full max-h-[68px] h-full !p-4 bg-dark',
        tabList: 'w-full h-full min-h-7 bg-inputColor !py-2 gap-0 rounded-md',
        panel: 'p-0 h-full',
        tab: 'w-full h-full min-h-7 p-1',
        cursor: 'bg-btn-grad rounded !text-white',
        tabContent:
          'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium font-rubik leading-tight',
      }}
      selectedKey={Array.from(activeTab)[0]}
      size="lg"
      onSelectionChange={handleSelectionChange}
    >
      <Tab key="send" title="You Offer" onMouseEnter={() => onTabHover('receive')} />
      <Tab key="receive" title="You Receive" onMouseEnter={() => onTabHover('send')} />
    </Tabs>
  );
});

export default TradeTabs;
