import { Item } from '@web/src/app/(translated)/[locale]/trade/client';
import ItemCard from '@web/src/components/item/ItemCard';
import { forwardRef, memo, useRef } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';

import CustomScroller from './CustomScroller';

interface TradeGridProps {
    data: Array<{ item: Item }>;
    onItemClick: (item: Item) => void;
    isRight?: boolean;
    animateItems?: boolean;
    className?: string;
    customFirstItem?: React.ReactNode;
}

const TradeGrid = memo(function TradeGrid({
    data,
    onItemClick,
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

    const renderItem = (index: number) => {
        // If there's a custom first item and this is the first index
        if (customFirstItem && index === 0) {
            return customFirstItem;
        }

        const dataIndex = customFirstItem ? index - 1 : index;
        if (dataIndex >= data.length) return null;

        const itemData = data[dataIndex];

        if (animateItems && !hasAnimated.current && index <= 14) {
            return (
                <div className='h-full w-full'>
                    <ItemCard
                        onClick={() => onItemClick(itemData.item)}
                        item={itemData.item}
                        isRight={isRight}
                        key={`${itemData.item.title}-${index}`}
                    />
                </div>
            );
        }

        return (
            <div className='h-full w-full'>
                <ItemCard
                    onClick={() => onItemClick(itemData.item)}
                    key={index}
                    item={itemData.item}
                    isRight={isRight}
                />
            </div>
        );
    };

    return (
        <VirtuosoGrid
            className={`h-full ${className}`}
            totalCount={customFirstItem ? data.length + 1 : data.length}
            components={{
                Scroller: forwardRef<HTMLDivElement>(
                    (scrollerProps, scrollerRef) => (
                        <CustomScroller
                            {...scrollerProps}
                            ref={scrollerRef}
                            isRight={isRight}
                        />
                    )
                ),
            }}
            itemContent={renderItem}
            listClassName='grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] [grid-auto-rows:200px] gap-2 place-items-start'
            itemClassName='shadow-md h-full w-full'
        />
    );
});

export default TradeGrid;
