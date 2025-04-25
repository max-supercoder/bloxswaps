import { InventoryItem } from '@web/src/@types/api.responses';
import ItemCard from '@web/src/components/trade/cards/ItemCard';
import { useIsMobile } from '@web/src/hooks/useIsMobile';
import { InventoryViewMode } from '@web/src/hooks/useSendInventorySync';
import { useInventoryStore } from '@web/src/stores/inventory';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { Decimal } from 'decimal.js';
import { AlertOctagonIcon } from 'lucide-react';
import React, { memo, useCallback, useEffect, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';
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

/**
 * Trade Grid
 * @param data - The data to display in the grid
 * @param isRight - Whether the grid is on the right side
 * @param animateItems - Whether to animate the items
 * @param className - The className to apply to the grid
 */
function TradeGrid(props: TradeGridProps): JSX.Element {
  const {
    data,
    isRight = false,
    animateItems = false,
    className = '',
    customFirstItem,
    usedKey = '',
  } = props;
  const { activeTrade } = useTradeStore();
  const { resetFilters } = useProductsStore();
  const { sendTradeActiveTab } = useInventoryStore();
  const isMobile = useIsMobile();
  const isLocked = !!activeTrade; // Lock the grid if there's an active trade

  // Use ref to ensure animation only happens on initial mount
  const hasAnimated = useRef(false);
  if (animateItems && !hasAnimated.current) {
    hasAnimated.current = true;
  }

  const overscanCount = isMobile ? MOBILE_OVERSCAN : DESKTOP_OVERSCAN;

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

  // Memoize the renderItem function to prevent re-renders
  const renderItem = useCallback(
    (index: number) => {
      // If there's a custom first item and this is the first index
      if (customFirstItem && index === 0) {
        return customFirstItem;
      }

      const dataIndex = customFirstItem ? index - 1 : index;
      if (dataIndex >= data.length || !data[dataIndex]) return null;

      const itemData = data[dataIndex];

      const isOverstock =
        itemData.availableQuantity > itemData.stockLimit || !itemData.currentPrices
          ? true
          : new Decimal(itemData.currentPrices.buyPrice).equals(0);

      const shownQuantity = isRight
        ? itemData.availableQuantity
        : sendTradeActiveTab === InventoryViewMode.USER
          ? itemData.userQuantity
          : 0;
      return (
        <div className="h-full w-full">
          <ItemCard
            key={`${itemData.id}-${itemData.rarity}-${isRight}-grid`}
            disabled={isLocked}
            isOverstock={isOverstock}
            isRight={isRight}
            item={itemData}
            quantity={shownQuantity}
          />
        </div>
      );
    },
    [customFirstItem, data, isLocked, isRight, sendTradeActiveTab]
  );

  // Use a simple div for the scroller
  const ScrollerComponent = useCallback(
    (props: any) => {
      return <CustomScroller className="scrollbar-default" {...props} isRight={isRight} />;
    },
    [isRight]
  );

  return (
    <div key={`trade-grid-${usedKey.length > 0 ? usedKey : 'default'}`} className="relative h-full">
      {data.length === 0 && (
        <div className="h-full w-full flex flex-col items-center justify-center bg-dark-blue-two/30 rounded-md">
          <div className="p-6 text-center flex flex-col items-center justify-center">
            <AlertOctagonIcon className="h-10 w-10 text-yellow-500 mb-2" />
            <h3 className="text-lg font-semibold text-white/90 mb-2">No Items Found</h3>
            <p className="text-white/60 text-sm">Try adjusting your filters or search criteria.</p>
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
          }}
          itemClassName={`h-full w-full ${isLocked ? 'pointer-events-none opacity-70' : ''}`}
          itemContent={renderItem as any}
          listClassName="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7 5xl:grid-cols-8 [grid-auto-rows:9.875rem] md:[grid-auto-rows:11.875rem] gap-0.5 place-items-start px-4 lg:px-0"
          overscan={overscanCount}
          totalCount={customFirstItem ? data.length + 1 : data.length}
        />
      )}
      {isLocked && (
        <div className="absolute inset-0 flex items-center justify-center backdrop-blur-sm bg-black/30">
          <div className="bg-white/10 backdrop-blur-md p-6 rounded-lg text-center">
            <h3 className="text-xl font-semibold text-white mb-2">Active Trade in Progress</h3>
            <p className="text-white/80">
              Please finish your current trade before starting a new one.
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
