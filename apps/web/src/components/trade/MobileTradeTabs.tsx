import type {
  InventoryItemDetailsResponseDto,
  ItemDetailsQuantityResponseDto,
} from "@bloxswaps/dto";
import { Button } from "@heroui/react";
import ReceiveTrade from "@web/src/components/trade/grids/ReceiveTrade";
import SendTrade from "@web/src/components/trade/grids/SendTrade";
import type { InventoryViewMode } from "@web/src/hooks/inventory/useSendInventorySync";
import { useIsRTL } from "@web/src/hooks/util/useIsRTL";
import { useInventoryStore } from "@web/src/stores/inventory";
import { useTranslations } from "next-intl";
import React, {
  type Key,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import SearchCard from "./cards/SearchCard";

interface MobileTradeTabsProps {
  onStartInventorySync: () => void;
  siteItems?: ItemDetailsQuantityResponseDto[];
  receiveItems?: ItemDetailsQuantityResponseDto[];
  userItems?: InventoryItemDetailsResponseDto[];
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
  const isRTL = useIsRTL();

  const handleTabChange = (tab: Key) => {
    setSelectedTab(tab);
  };

  const handleViewChange = (view: InventoryViewMode) => {
    setSendTradeActiveTab(view);
  };

  const isUserSwiping = useRef(false);

  useEffect(() => {
    if (isUserSwiping.current) return;
    if (scrollContainerRef.current) {
      const containerWidth = scrollContainerRef.current.offsetWidth;
      const scrollPosition =
        selectedTab === "you-offer"
          ? 0
          : isRTL
            ? -containerWidth
            : containerWidth;
      scrollContainerRef.current.scrollTo({
        left: scrollPosition,
        behavior: "smooth",
      });
    }
  }, [selectedTab, isRTL]);

  const handleScrollEnd = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const scrollRatio = Math.abs(container.scrollLeft) / container.offsetWidth;
    const snappedTab = scrollRatio > 0.5 ? "you-receive" : "you-offer";
    if (snappedTab !== selectedTab) {
      isUserSwiping.current = true;
      setSelectedTab(snappedTab);
      setTimeout(() => {
        isUserSwiping.current = false;
      }, 100);
    }
  }, [selectedTab]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.addEventListener("scrollend", handleScrollEnd);
    return () => container.removeEventListener("scrollend", handleScrollEnd);
  }, [handleScrollEnd]);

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
        <div className="w-full h-11 rounded-lg p-1.5 flex items-center justify-around relative border border-white/5 bg-overlay">
          <div
            className="absolute h-8 w-[calc(50%-0.375rem)] rounded-md z-0 start-1.5 transition-transform duration-300 ease-out bg-linear-to-r from-[#D31027] to-accent"
            style={{
              transform: `translateX(${selectedTab === "you-offer" ? "0" : isRTL ? "-100%" : "100%"})`,
            }}
          />
          <Button
            className={`w-full z-1 font-semibold text-sm tracking-wide ${buttonStyles.offer}`}
            size="sm"
            variant="ghost"
            onPress={() => handleTabChange("you-offer")}
          >
            {t("PAGES.TRADE.COMMON.YOUR_OFFER")}
          </Button>
          <Button
            className={`w-full z-1 font-semibold text-sm tracking-wide ${buttonStyles.receive}`}
            size="sm"
            variant="ghost"
            onPress={() => handleTabChange("you-receive")}
          >
            {t("PAGES.TRADE.COMMON.YOU_RECEIVE")}
          </Button>
        </div>
      </div>

      {React.createElement(SearchCard, {
        activeTab: sendTradeActiveTab,
        isRight: selectedTab === "you-receive",
        tabs: [
          t("PAGES.TRADE.COMMON.MY_SKINS"),
          t("PAGES.TRADE.COMMON.ALL_SKINS"),
        ],
        onTabChange: (index: number) => {
          handleViewChange(index);
        },
      })}

      <div
        ref={scrollContainerRef}
        className="relative flex flex-row gap-2 overflow-x-auto snap-x snap-mandatory flex-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="w-full shrink-0 snap-start">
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
        <div className="w-full shrink-0 snap-start">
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
