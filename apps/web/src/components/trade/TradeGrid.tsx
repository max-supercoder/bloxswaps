import ItemCard from '@web/src/components/item/ItemCard';
import React, { memo, useEffect, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';

import { InventoryItem } from '@web/src/app/action.types';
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
function TradeGrid(props: TradeGridProps): JSX.Element {
  const { data, isRight = false, animateItems = false, className = '', customFirstItem } = props;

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

  // Function to render items
  const renderItem = (index: number) => {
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
          isRight={isRight}
          item={itemData}
        />
      </div>
    );
  };

  // Use a simple div for the scroller
  const ScrollerComponent = (props: any) => {
    return <CustomScroller className="scrollbar-default" {...props} isRight={isRight} />;
  };

  console.log('TradeGrid rendering with data length:', data.length);

  return (
    <VirtuosoGrid
      className={`h-full ${className}`}
      components={{
        Scroller: ScrollerComponent,
      }}
      itemClassName="shadow-md h-full w-full"
      // Use type assertion to bypass type checking
      itemContent={renderItem as any}
      listClassName="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7 5xl:grid-cols-8 [grid-auto-rows:9.875rem] md:[grid-auto-rows:11.875rem] gap-0.5 place-items-start px-4 lg:px-0"
      overscan={OVERSCAN}
      totalCount={customFirstItem ? data.length + 1 : data.length}
    />
  );
}

// // Apply memo to prevent unnecessary re-renders
// const TradeGrid = memo(TradeGridBase, (prevProps, nextProps) => {
//   // Deep compare data arrays by length and first few items
//   // This is a simplified comparison that could be expanded if needed
//   if (prevProps.data.length !== nextProps.data.length) {
//     return false; // Different lengths mean different data
//   }

//   // Compare customFirstItem by reference - this is fine since it should be memoized by parent
//   if (prevProps.customFirstItem !== nextProps.customFirstItem) {
//     return false;
//   }

//   // Other props should rarely change, but check them anyway
//   if (
//     prevProps.isRight !== nextProps.isRight ||
//     prevProps.animateItems !== nextProps.animateItems ||
//     prevProps.className !== nextProps.className
//   ) {
//     return false;
//   }

//   // If we got here, consider props equal and skip re-render
//   return true;
// });

// Set displayName for debugging
TradeGrid.displayName = 'TradeGrid';

export default memo(TradeGrid);
