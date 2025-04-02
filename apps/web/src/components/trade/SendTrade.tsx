/* eslint-disable @typescript-eslint/no-non-null-assertion */
import { Button, Link } from '@heroui/react';
import RobloxIcon from '@web/src/components/icons/svgs/roblox.svg';
import ImportCard from '@web/src/components/trade/ImportCard';
import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import TrustPilotBadge from '@web/src/components/trustpilot/TrustPilotBadge';
import { useAuthStore } from '@web/src/stores/auth';
import { useProductsStore } from '@web/src/stores/products';
import Image from 'next/image';
import React, { useCallback, useMemo, useState } from 'react';
import TradeGrid from './TradeGrid';

const LoginButton = React.memo(function LoginButton() {
  return (
    <Link href={`${process.env.NEXT_PUBLIC_API_BASE_URI}/auth/login`}>
      <Button
        aria-label="sign in via roblox"
        className="w-full py-[16px] bg-btn-grad border-[#fa4257] border-1 rounded-md shadow justify-center items-center flex"
      >
        <Image alt="roblox-logo" height={18} src={RobloxIcon} width={18} />
        <div className="text-white text-[13px] leading-4 font-semibold ">Sign In via Roblox</div>
      </Button>
    </Link>
  );
});

const LogInView = React.memo(function LogInView() {
  const [trustpilotData] = useState({
    numberOfReviews: 0,
    stars: 0,
  });

  return (
    <div className="w-full h-full pt-2">
      <div className="w-full h-full flex items-center max-h-auto bg-login bg-cover min-[912px]:py-0 py-5">
        <div className="w-[75%] m-auto flex flex-col gap-3.5 items-center justify-center">
          <Image
            alt="bloxswaps-logo"
            className="object-cover h-[20px] w-[117px]"
            height={117}
            src="/svg/Logo.svg"
            width={20}
          />
          <p className="text-center text-white text-[22px] font-bold  capitalize">
            Trade Your MM2 Weapons Instantly
          </p>
          <p className="text-center text-white/70 text-sm font-normal ">
            Login to view your MM2 inventory. Select weapons that you want to trade for your dream
            MM2 items. Choose from thousands of items to receive instantly from our bots inventory.
          </p>
          <LoginButton />
          <div className="flex items-center justify-center w-[75%]">
            <TrustPilotBadge
              numberOfReviews={trustpilotData.numberOfReviews}
              stars={trustpilotData.stars}
            />
          </div>
        </div>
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
  // Use more selective store selectors
  const allSendItems = useProductsStore((state) => state.allSendItems);
  const sendFilters = useProductsStore((state) => state.filters.send);

  // Memoize callbacks
  const handleImportClick = useCallback(() => {
    // set
  }, []);

  // Memoize the custom first item
  const customFirstItem = useMemo(
    () => <MemoizedImportCard onClick={handleImportClick} />,
    [handleImportClick]
  );

  // Filtering logic
  const filteredData = useMemo(() => {
    // For safety, check if data exists
    if (!allSendItems || allSendItems.length === 0) {
      return [];
    }

    // Extract filter values
    const { rarity, searchQuery, price, sortBy } = sendFilters;
    const hasRarityFilter = rarity && rarity.length > 0;
    const hasSearchFilter = searchQuery && searchQuery.trim() !== '';

    // For price filter, only consider it active if min > 0 or max < default max (100)
    // This helps ensure items are shown initially
    const hasPriceFilter = price && (price.min > 0 || (price.max < 100 && price.max > 0));

    // Filter items
    let result = allSendItems;

    // If filters are applied, filter the data
    if (hasRarityFilter || hasSearchFilter || hasPriceFilter) {
      result = allSendItems.filter((item) => {
        // Skip items without proper data
        if (!item || !item.itemDetails) return false;

        // Apply rarity filter if active
        if (hasRarityFilter && !rarity.includes(item.itemDetails.rarity)) {
          return false;
        }

        // Apply search filter if active
        if (hasSearchFilter) {
          // Safely access and normalize search fields
          const query = searchQuery.toLowerCase().trim();
          const title = (item.itemDetails.displayName || '').toLowerCase();
          const type = (item.itemDetails.type || '').toLowerCase();
          const rarity = (item.itemDetails.rarity || '').toLowerCase();

          // Check if any field contains the search query
          if (!title.includes(query) && !type.includes(query) && !rarity.includes(query)) {
            return false;
          }
        }

        // Apply price filter if active
        if (hasPriceFilter && typeof item.itemDetails.prices[0]?.sellPrice === 'number') {
          const itemPrice = item.itemDetails.prices[0]?.sellPrice;
          // Filter out items outside the price range
          if (itemPrice < price.min || (price.max > 0 && itemPrice > price.max)) {
            return false;
          }
        }

        // Item passed all active filters
        return true;
      });
    }

    // Apply sorting if sortBy is provided
    if (sortBy && sortBy.sortFn) {
      console.log('sorting', sortBy.sortFn);
      result = [...result].sort(sortBy.sortFn);
    }

    return result;
  }, [sendFilters, allSendItems]);

  console.log('TradeView rendering with filtered data length:', filteredData.length);

  return (
    <div className="flex-1 pt-2">
      {React.createElement(TradeGrid as any, {
        customFirstItem,
        data: filteredData,
      })}
    </div>
  );
});

const SendTrade = function SendTrade() {
  // Use more selective store selector

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const offerCardProps = useMemo(
    () => ({
      body: 'Browse your items on the left to start building your offer.',
      subtitle: 'Add the items you want to trade from your inventory.',
      title: 'You Offer',
    }),
    []
  );

  return (
    <div className="h-full flex flex-col">
      <div className="flex-shrink-0 hidden lg:flex">
        <OfferTradeCard {...offerCardProps} />
      </div>
      {isAuthenticated ? <TradeView /> : <LogInView />}
    </div>
  );
};

export default SendTrade;
