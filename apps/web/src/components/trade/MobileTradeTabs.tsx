import { Button } from "@heroui/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
import ReceiveTrade from "@web/src/components/trade/grids/ReceiveTrade";
import SendTrade from "@web/src/components/trade/grids/SendTrade";
import type { InventoryViewMode } from "@web/src/hooks/inventory/useSendInventorySync";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useTranslations } from "next-intl";
import React, { type Key, memo, useEffect, useMemo, useRef, useState } from "react";
import SearchCard from "./cards/SearchCard";

interface MobileTradeTabsProps {
  onStartInventorySync: () => void;
  siteItems?: InventoryItem[];
  receiveItems?: InventoryItem[];
  userItems?: InventoryItem[];
  userInventoryError?: Error | null;
  onRetryUserInventory?: () => void;
  siteItemsError?: Error | null;
  onRetrySiteItems?: () => void;
}

const MobileTradeTabs = ({
  onStartInventorySync,
  siteItems,
  receiveItems,
  userItems,
  userInventoryError,
  onRetryUserInventory,
  siteItemsError,
  onRetrySiteItems,
}: MobileTradeTabsProps) => {
  const [selectedTab, setSelectedTab] = useState<Key>("you-offer");
  const { setSendTradeActiveTab, sendTradeActiveTab } = useInventoryStore();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const t = useTranslations();

  const handleTabChange = (tab: Key) => {
    setSelectedTab(tab);
  };

  const handleViewChange = (view: InventoryViewMode) => {
    setSendTradeActiveTab(view);
  };

  useEffect(() => {
    if (scrollContainerRef.current) {
      const containerWidth = scrollContainerRef.current.offsetWidth;
      const scrollPosition = selectedTab === "you-offer" ? 0 : containerWidth;
      scrollContainerRef.current.scrollTo({
        left: scrollPosition,
        behavior: "smooth",
      });
    }
  }, [selectedTab]);

  const buttonStyles = useMemo(
    () => ({
      offer: selectedTab === "you-offer" ? "text-white" : "text-[#636F9B]",
      receive: selectedTab === "you-receive" ? "text-white" : "text-[#636F9B]",
    }),
    [selectedTab],
  );

  return (
    <div className="w-full h-full flex flex-col gap-0 relative">
      <div className="w-full px-4 mt-2">
        <div className="w-full h-10 rounded-md p-2 flex items-center justify-around relative bg-gray-900">
          <div
            className="absolute h-8 w-[calc(50%-0.5rem)] bg-btn-grad rounded-md z-0 left-2"
            style={{
              transform: `translateX(${selectedTab === "you-offer" ? "0" : "100%"})`,
            }}
          />
          <Button
            className={`w-full ${buttonStyles.offer}`}
            size="sm"
            variant="light"
            onPress={() => handleTabChange("you-offer")}
          >
            {t("PAGES.TRADE.COMMON.YOUR_OFFER")}
          </Button>
          <Button
            className={`w-full ${buttonStyles.receive}`}
            size="sm"
            variant="light"
            onPress={() => handleTabChange("you-receive")}
          >
            {t("PAGES.TRADE.COMMON.YOU_RECEIVE")}
          </Button>
        </div>
      </div>

      {React.createElement(SearchCard, {
        activeTab: sendTradeActiveTab,
        isRight: selectedTab === "you-receive",
        tabs: [t("PAGES.TRADE.COMMON.MY_SKINS"), t("PAGES.TRADE.COMMON.ALL_SKINS")],
        onTabChange: (index: number) => {
          handleViewChange(index);
        },
      })}

      <div
        ref={scrollContainerRef}
        className="relative flex flex-row overflow-hidden flex-1 scroll-smooth"
      >
        <div className="w-full shrink-0 scroll-snap-align-start">
          <SendTrade
            siteItems={siteItems}
            userItems={userItems}
            onStartInventorySync={onStartInventorySync}
            userInventoryError={userInventoryError}
            onRetryUserInventory={onRetryUserInventory}
            siteItemsError={siteItemsError}
            onRetrySiteItems={onRetrySiteItems}
          />
        </div>
        <div className="w-full shrink-0 scroll-snap-align-start">
          <ReceiveTrade
            items={receiveItems}
            siteItemsError={siteItemsError}
            onRetrySiteItems={onRetrySiteItems}
          />
        </div>
      </div>
    </div>
  );
};

export default memo(MobileTradeTabs);
