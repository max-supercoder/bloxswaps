import ItemCard from '@web/src/components/item/ItemCard';
import { Item } from '@web/src/data/mockData';
import { forwardRef, memo, useEffect, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';

import CustomScroller from './CustomScroller';

interface TradeGridProps {
  data: Array<{ item: Item }>;
  isRight?: boolean;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
}

const OVERSCAN = 20;

const TradeGrid = memo(function TradeGrid({
  data,
  isRight = false,
  animateItems = false,
  className = '',
  customFirstItem,
}: TradeGridProps) {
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

      data.slice(startIndex, endIndex).forEach(({ item }) => {
        if (item.image) {
          const img = new Image();
          img.src = item.image;
        }
      });
    };

    preloadImages();
  }, [data]);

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
            key={`${itemData.item.title}-${itemData.item.rarity}-${isRight}`}
            isRight={isRight}
            item={itemData.item}
          />
        </div>
      );
    }

    return (
      <div className="h-full w-full">
        <ItemCard
          key={`${itemData.item.title}-${itemData.item.rarity}-${isRight}`}
          isRight={isRight}
          item={itemData.item}
        />
      </div>
    );
  };

  return (
    <VirtuosoGrid
      className={`h-full ${className}`}
      components={{
        Scroller: forwardRef<HTMLDivElement>(
          function TradeGridScroller(scrollerProps, scrollerRef) {
            return <CustomScroller {...scrollerProps} ref={scrollerRef} isRight={isRight} />;
          }
        ),
      }}
      itemClassName="shadow-md h-full w-full"
      itemContent={renderItem}
      listClassName="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 3xl:grid-cols-6 4xl:grid-cols-7 5xl:grid-cols-8 [grid-auto-rows:9.875rem] md:[grid-auto-rows:11.875rem] gap-0.5 place-items-start px-4 lg:px-0"
      overscan={OVERSCAN}
      totalCount={customFirstItem ? data.length + 1 : data.length}
    />
  );
});

export default TradeGrid;
