'use client';

import { Button } from '@heroui/react';
import LoginBg from '@web/public/images/trade-login-bg.png';
import Logo from '@web/public/svg/Logo.svg';
import ImportCard from '@web/src/components/trade/cards/ImportCard';
import OfferTradeCard from '@web/src/components/trade/cards/OfferTradeCard';
import TradeGrid from '@web/src/components/trade/grids/TradeGrid';
import RobloxIcon from '@web/src/components/ui/icons/svgs/roblox.svg';
import { useFilteredItems } from '@web/src/hooks/useFilteredItems';
import { useDeviceType } from '@web/src/hooks/useIsMobile';
import { InventoryViewMode } from '@web/src/hooks/useSendInventorySync';
import { useAuthStore } from '@web/src/stores/auth';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useProductsStore } from '@web/src/stores/products';
import Image from 'next/image';
import React, { useCallback, useMemo, useState } from 'react';

const LoginButton = React.memo(function LoginButton() {
  const { openLoginModal } = useAuthStore();
  return (
    <Button
      aria-label="sign in via roblox"
      className="w-full max-w-md py-[16px] bg-btn-grad border-[#fa4257] border-1 rounded-md shadow justify-center items-center flex"
      onPress={openLoginModal}
    >
      <Image alt="roblox-logo" height={18} src={RobloxIcon} width={18} />
      <div className="text-white text-[13px] leading-4 font-semibold ml-2">Sign In via Roblox</div>
    </Button>
  );
});

const LogInView = React.memo(function LogInView() {
  const [trustpilotData] = useState({
    numberOfReviews: 0,
    stars: 0,
  });

  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';

  return (
    <div className="w-full h-full pt-2">
      <div className="w-full h-full flex items-center max-h-auto min-[912px]:py-0 py-5 relative">
        <div
          className={`${isMobileOrTablet ? 'w-[90%]' : 'w-[75%]'} m-auto flex flex-col gap-3.5 items-center justify-center z-10 relative`}
        >
          <Image
            alt="bloxswaps-logo"
            className={`object-cover ${isMobileOrTablet ? 'h-[32px] w-[187px]' : 'h-[40px] w-[234px]'}`}
            quality={100}
            src={Logo}
          />
          <p
            className={`text-center text-white ${isMobileOrTablet ? 'text-lg' : 'text-[22px]'} font-bold capitalize`}
          >
            Trade Your MM2 Weapons Instantly
          </p>
          <p
            className={`text-center text-white/70 ${isMobileOrTablet ? 'text-xs px-4' : 'text-sm'} font-normal`}
          >
            Login to view your MM2 inventory. Select weapons that you want to trade for your dream
            MM2 items. Choose from thousands of items to receive instantly from our bots inventory.
          </p>
          <LoginButton />
          {/* <div className="flex items-center justify-center w-[75%]">
            <TrustPilotBadge
              numberOfReviews={trustpilotData.numberOfReviews}
              stars={trustpilotData.stars}
            />
          </div> */}
        </div>
        <Image
          fill
          alt="bloxswaps-logo"
          className={`object-center object-cover ${isMobileOrTablet ? 'opacity-50' : '2xl:object-fill'} z-0`}
          quality={isMobileOrTablet ? 80 : 100}
          src={LoginBg}
        />
      </div>
    </div>
  );
});

// Memoize the ImportCard wrapper to prevent re-creation on render
const MemoizedImportCard = React.memo(({ onClick }: { onClick: () => void }) => (
  <ImportCard onClick={onClick} />
));
MemoizedImportCard.displayName = 'MemoizedImportCard';

const TradeView = React.memo(function TradeView() {
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';

  // Select the raw source inventories and filters
  const siteInventory = useProductsStore((state) => state.allSendItems);
  const userInventory = useInventoryStore((state) => state.userInventory);
  const { filters } = useProductsStore();
  const { sendTradeActiveTab } = useInventoryStore();

  // Determine the correct source data based on the active tab
  const sourceInventory = useMemo(() => {
    return sendTradeActiveTab === InventoryViewMode.SITE ? siteInventory : userInventory;
  }, [sendTradeActiveTab, siteInventory, userInventory]);

  // Use the centralized hook for filtering the selected source data
  const filteredData = useFilteredItems(sourceInventory, filters.send);

  // Memoize callbacks
  const handleImportClick = useCallback(() => {
    // TODO: Implement import logic if needed
  }, []);

  // Memoize the custom first item - only show on desktop
  const customFirstItem = useMemo(
    () => (!isMobileOrTablet ? <MemoizedImportCard onClick={handleImportClick} /> : null),
    [handleImportClick, isMobileOrTablet]
  );

  return (
    <div className="flex-1 pt-2">
      {React.createElement(TradeGrid, {
        customFirstItem,
        data: filteredData,
        usedKey: 'send-trade-desktop',
      })}
    </div>
  );
});

const SendTrade = function SendTrade() {
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const offerCardProps = useMemo(
    () => ({
      body: 'Browse your items on the left to start building your offer.',
      subtitle: 'Add the items you want to trade from your inventory.',
      title: 'Your Offer',
    }),
    []
  );

  return (
    <div className="h-full flex-shrink-0 w-full flex flex-col">
      {!isMobileOrTablet && (
        <div className="flex-shrink-0">
          <OfferTradeCard {...offerCardProps} />
        </div>
      )}
      {isAuthenticated ? <TradeView /> : <LogInView />}
    </div>
  );
};

export default SendTrade;
