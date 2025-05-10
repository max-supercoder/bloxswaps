import OfferTradeCard from '@web/src/components/trade/cards/OfferTradeCard';
import { useProductsStore } from '@web/src/stores/products';

import TradeGrid from '@web/src/components/trade/grids/TradeGrid';
import { useFilteredItems } from '@web/src/hooks/useFilteredItems';
import React from 'react';

export default function ReceiveTrade() {
  // Selectively subscribe to only the receive filters
  const { allReceiveItems } = useProductsStore();
  const receiveFilters = useProductsStore((state) => state.filters.receive);

  // Use the centralized hook for filtering - Now returns array directly
  const filteredData = useFilteredItems(allReceiveItems, receiveFilters);

  return (
    <div className="h-full flex-shrink-0 w-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 hidden min-[1367px]:flex">
        <OfferTradeCard
          body="Pick your dream MM2 items from the right to complete the trade."
          isRight={true}
          subtitle="Choose the items you want to receive from our inventory."
          title="You Receive"
        />
      </div>
      <div className="flex-1 pt-2">
        {React.createElement(TradeGrid, {
          animateItems: true,
          data: filteredData,
          isRight: true,
          usedKey: 'receive-trade-desktop',
        })}
      </div>
    </div>
  );
}
