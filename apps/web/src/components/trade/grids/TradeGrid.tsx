'use client';

import { cn } from '@heroui/theme';
import { InventoryItem } from '@web/src/@types/api.responses';
import ItemCard from '@web/src/components/trade/cards/ItemCard';
import MobileImportCard from '@web/src/components/trade/cards/MobileImportCard';
import { useDeviceType } from '@web/src/hooks/useIsMobile';
import { InventoryViewMode } from '@web/src/hooks/useSendInventorySync';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useTradeStore } from '@web/src/stores/trade';
import { Decimal } from 'decimal.js';
import { AlertOctagonIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';
import MobileItemCard from '../cards/MobileItemCard';
import ResetFiltersButton from '../filters/ResetFiltersButton';
import CustomScroller from './CustomScroller';

interface TradeGridProps {
  data: InventoryItem[];
  isRight?: boolean;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
  usedKey?: string;
}

const DESKTOP_OVERSCAN = 20;
const MOBILE_OVERSCAN = 14;
const TABLET_OVERSCAN = 16;

/**
 * Trade Grid
 * @param data - The data to display in the grid
 * @param isRight - Whether the grid is on the right side
 * @param animateItems - Whether to animate the items
 * @param className - The className to apply to the grid
 */
function TradeGrid(props: TradeGridProps): React.ReactNode {
  const {
    data,
    isRight = false,
    animateItems = false,
    className = '',
    customFirstItem,
    usedKey = '',
  } = props;
  const { activeTrade } = useTradeStore();
  const { sendTradeActiveTab } = useInventoryStore();
  const deviceType = useDeviceType();
  const t = useTranslations();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';
  const isLocked = !!activeTrade; // Lock the grid if there's an active trade

  // Use ref to ensure animation only happens on initial mount
  const hasAnimated = useRef(false);
  if (animateItems && !hasAnimated.current) {
    hasAnimated.current = true;
  }

  // Set overscan based on device type
  const overscanCount = useMemo(() => {
    switch (deviceType) {
      case 'mobile':
        return MOBILE_OVERSCAN;
      case 'tablet':
        return TABLET_OVERSCAN;
      default:
        return DESKTOP_OVERSCAN;
    }
  }, [deviceType]);

  // Preload images for visible and nearby items
  useEffect(() => {
    const preloadImages = () => {
      const itemsToPreload = overscanCount * 2;
      const endIndex = Math.min(data.length, itemsToPreload);

      data.slice(0, endIndex).forEach((item) => {
        if (item.image) {
          const img = new Image();
          img.src = item.image;
        }
      });
    };

    const timer = setTimeout(preloadImages, 0);
    return () => clearTimeout(timer);
  }, [data, overscanCount]);

  // Create mobile import card instance for index 0 when on mobile/tablet
  const mobileImportCard = useCallback(() => {
    return !isRight ? <MobileImportCard /> : null;
  }, [isRight]);

  // Memoize the renderItem function to prevent re-renders
  const renderItem = useCallback(
    (index: number) => {
      // For mobile/tablet view, use MobileImportCard as first item in left grid
      if (isMobileOrTablet && !isRight && index === 0) {
        return mobileImportCard();
      }

      // If there's a custom first item and this is the first index, but we're not on mobile/tablet
      if (!isMobileOrTablet && customFirstItem && index === 0) {
        return customFirstItem;
      }

      // Adjust data index based on whether we're showing a custom/mobile first item
      const hasFirstItem = (isMobileOrTablet && !isRight) || (!isMobileOrTablet && customFirstItem);
      const dataIndex = hasFirstItem ? index - 1 : index;

      if (dataIndex >= data.length || !data[dataIndex]) return null;

      const itemData = data[dataIndex];

      const isOverstock =
        (itemData.availableQuantity >= itemData.stockLimit || !itemData.currentPrices
          ? true
          : new Decimal(itemData.currentPrices.buyPrice).equals(0)) && !isRight;

      const shownQuantity = isRight
        ? itemData.availableQuantity
        : sendTradeActiveTab === InventoryViewMode.USER
          ? itemData.userQuantity
          : 0;

      return (
        <div className="h-full w-full">
          {isMobileOrTablet ? (
            <MobileItemCard
              key={`${itemData.id}-${itemData.rarity}-${isRight ? 'right' : 'left'}-grid`}
              isOverstock={isOverstock}
              isRight={isRight}
              item={itemData}
              quantity={shownQuantity}
            />
          ) : (
            <ItemCard
              key={`${itemData.id}-${itemData.rarity}-${isRight ? 'right' : 'left'}-grid`}
              disabled={isLocked}
              isOverstock={isOverstock}
              isRight={isRight}
              item={itemData}
              quantity={shownQuantity}
            />
          )}
        </div>
      );
    },
    [
      customFirstItem,
      data,
      isLocked,
      isRight,
      sendTradeActiveTab,
      isMobileOrTablet,
      mobileImportCard,
    ]
  );

  // Use a simple div for the scroller
  const ScrollerComponent = useCallback(
    (props: any) => {
      return <CustomScroller className="scrollbar-default" {...props} isRight={isRight} />;
    },
    [isRight]
  );

  // Adjust total count for mobile/tablet first item
  const totalCount = useMemo(() => {
    if (isMobileOrTablet && !isRight) {
      return data.length + 1; // Add one for the mobile import card
    }
    return customFirstItem ? data.length + 1 : data.length;
  }, [data.length, customFirstItem, isMobileOrTablet, isRight]);

  // Dynamic grid columns based on device type and screen size
  const gridColumns = useMemo(() => {
    if (deviceType === 'mobile') {
      return 'grid-cols-3 xs:grid-cols-4';
    }
    if (deviceType === 'tablet') {
      return 'grid-cols-6 md:grid-cols-7';
    }
    return 'grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7 5xl:grid-cols-8';
  }, [deviceType]);

  // Dynamic grid row height based on device type
  const gridRowHeight = useMemo(() => {
    if (deviceType === 'mobile' || deviceType === 'tablet') {
      return '[grid-auto-rows:8rem]';
    }
    return '[grid-auto-rows:11.875rem]';
  }, [deviceType]);

  return (
    <div key={`trade-grid-${usedKey.length > 0 ? usedKey : 'default'}`} className="relative h-full">
      {data.length === 0 && (
        <div className="h-full w-full flex flex-col items-center justify-center bg-dark-blue-two/30 rounded-md">
          <div className="p-6 text-center flex flex-col items-center justify-center">
            <AlertOctagonIcon className="h-10 w-10 text-yellow-500 mb-2" />
            <h3 className="text-lg font-semibold text-white/90 mb-2">
              {t('PAGES.TRADE.TRADE_GRID.NO_ITEMS_FOUND')}
            </h3>
            <p className="text-white/60 text-sm">
              {t('PAGES.TRADE.TRADE_GRID.TRY_ADJUSTING_FILTERS')}
            </p>
            <div className="mt-4">
              <ResetFiltersButton />
            </div>
          </div>
        </div>
      )}
      {data.length > 0 && (
        <VirtuosoGrid
          className={`h-full ${className} ${isLocked ? 'pointer-events-none opacity-70' : ''}`}
          components={{
            Scroller: ScrollerComponent,
            Footer: () => {
              if (!isMobileOrTablet) return null;
              return (
                <div className="h-20">
                  <div className="h-20" />
                </div>
              );
            },
          }}
          itemClassName={`h-full w-full ${isLocked ? 'pointer-events-none opacity-70' : ''}`}
          itemContent={renderItem as any}
          listClassName={cn('grid', gridColumns, gridRowHeight, 'place-items-start', 'gap-0.5')}
          overscan={overscanCount}
          totalCount={totalCount}
        />
      )}
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center backdrop-blur-sm bg-black/30">
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-lg text-center">
            <h3 className="text-xl font-semibold text-white mb-2">
              {t('PAGES.TRADE.TRADE_GRID.ACTIVE_TRADE_IN_PROGRESS')}
            </h3>
            <p className="text-white/80">
              {t('PAGES.TRADE.TRADE_GRID.ACTIVE_TRADE_IN_PROGRESS_DESCRIPTION')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// Set displayName for debugging
TradeGrid.displayName = 'TradeGrid';

export default memo(TradeGrid);
