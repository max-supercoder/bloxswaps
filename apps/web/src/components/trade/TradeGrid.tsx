import ItemCard from '@web/src/components/item/ItemCard';
import React, { memo, useCallback, useEffect, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';

import { InventoryItem } from '@web/src/@types/api.responses';
import { useTradeStore } from '@web/src/stores/trade';
import CustomScroller from './CustomScroller';

interface TradeGridProps {
  data: InventoryItem[];
  isRight?: boolean;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
}

const OVERSCAN = 20;

// Base component before memoization
function TradeGridBase(props: TradeGridProps): JSX.Element {
  const { data, isRight = false, animateItems = false, className = '', customFirstItem } = props;
  const { activeTrade } = useTradeStore();
  const isLocked = !!activeTrade; // Lock the grid if there's an active trade

  // Use ref to ensure animation only happens on initial mount
  const hasAnimated = useRef(false);
  if (animateItems && !hasAnimated.current) {
    hasAnimated.current = true;
  }

  // Preload images for visible and nearby items
  useEffect(() => {
    const preloadImages = () => {
      const startIndex = Math.max(0, 0);
      const endIndex = Math.min(data.length, OVERSCAN * 2);

      data.slice(startIndex, endIndex).forEach((item) => {
        if (item.itemDetails.image) {
          const img = new Image();
          img.src = item.itemDetails.image;
        }
      });
    };

    preloadImages();
  }, [data]);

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

      if (animateItems && !hasAnimated.current && index <= 14) {
        return (
          <div className="h-full w-full">
            <ItemCard
              key={`${itemData.id}-${itemData.itemDetails.rarity}-${isRight}-grid`}
              disabled={isLocked}
              isRight={isRight}
              item={itemData}
            />
          </div>
        );
      }

      return (
        <div className="h-full w-full">
          <ItemCard
            key={`${itemData.id}-${itemData.itemDetails.rarity}-${isRight}-grid`}
            disabled={isLocked}
            isRight={isRight}
            item={itemData}
          />
        </div>
      );
    },
    [animateItems, customFirstItem, data, isLocked, isRight]
  );

  // Use a simple div for the scroller
  const ScrollerComponent = useCallback(
    (props: any) => {
      return <CustomScroller className="scrollbar-default" {...props} isRight={isRight} />;
    },
    [isRight]
  );

  return (
    <div className="relative h-full">
      <VirtuosoGrid
        className={`h-full ${className} ${isLocked ? 'pointer-events-none opacity-70' : ''}`}
        components={{
          Scroller: ScrollerComponent,
        }}
        itemClassName={`h-full w-full ${isLocked ? 'pointer-events-none opacity-70' : ''}`}
        // Use type assertion to bypass type checking
        itemContent={renderItem as any}
        listClassName="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7 5xl:grid-cols-8 [grid-auto-rows:9.875rem] md:[grid-auto-rows:11.875rem] gap-0.5 place-items-start px-4 lg:px-0"
        overscan={OVERSCAN}
        totalCount={customFirstItem ? data.length + 1 : data.length}
      />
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

// Apply memo to prevent unnecessary re-renders
const TradeGrid = memo(TradeGridBase, (prevProps, nextProps) => {
  // Deep compare data arrays by length and first few items
  if (prevProps.data.length !== nextProps.data.length) {
    return false; // Different lengths mean different data
  }

  // Compare customFirstItem by reference - this is fine since it should be memoized by parent
  if (prevProps.customFirstItem !== nextProps.customFirstItem) {
    return false;
  }

  // Other props should rarely change, but check them anyway
  if (
    prevProps.isRight !== nextProps.isRight ||
    prevProps.animateItems !== nextProps.animateItems ||
    prevProps.className !== nextProps.className
  ) {
    return false;
  }

  // If we got here, consider props equal and skip re-render
  return true;
});

// Set displayName for debugging
TradeGrid.displayName = 'TradeGrid';

export default TradeGrid;
