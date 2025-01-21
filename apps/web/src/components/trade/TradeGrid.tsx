import ItemCard from '@web/src/components/item/ItemCard';
import { Item } from '@web/src/data/mockData';
import { memo, useCallback, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';

import CustomScroller from './CustomScroller';

interface TradeGridProps {
  data: Array<{ item: Item }>;
  isRight?: boolean;
  animateItems?: boolean;
  className?: string;
  customFirstItem?: React.ReactNode;
}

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

  const renderItem = useCallback(
    (index: number) => {
      // If there's a custom first item and this is the first index
      if (customFirstItem && index === 0) {
        return customFirstItem;
      }

      const dataIndex = customFirstItem ? index - 1 : index;
      if (dataIndex >= data.length || !data[dataIndex]) return null;

      const itemData = data[dataIndex];

      return (
        <div className="h-full w-full">
          <ItemCard
            key={`${itemData.item.title}-${index}`}
            isRight={isRight}
            item={itemData.item}
          />
        </div>
      );
    },
    [customFirstItem, data, isRight]
  );

  return (
    <VirtuosoGrid
      className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 overflow-y-auto ${className}`}
      components={{
        Scroller: CustomScroller,
      }}
      itemContent={renderItem}
      overscan={10}
      style={{ height: '100%' }}
      totalCount={customFirstItem ? data.length + 1 : data.length}
    />
  );
});

export default TradeGrid;
