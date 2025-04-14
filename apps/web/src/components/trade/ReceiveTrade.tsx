import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import { useProductsStore } from '@web/src/stores/products';

import { useFilteredItems } from '@web/src/hooks/useFilteredItems';
import React from 'react';
import TradeGrid from './TradeGrid';

export default function ReceiveTrade() {
  // Selectively subscribe to only the receive filters
  const { allReceiveItems } = useProductsStore();
  const receiveFilters = useProductsStore((state) => state.filters.receive);

  // Use the centralized hook for filtering - Now returns array directly
  const filteredData = useFilteredItems(allReceiveItems, receiveFilters);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 hidden lg:flex">
        <OfferTradeCard
          body="Pick your dream MM2 items from the right to complete the trade."
          isRight={true}
          subtitle="Choose the items you want to receive from our inventory."
          title="You Receive"
        />
      </div>
      <div className="flex-1 pt-2">
        {React.createElement(TradeGrid as any, {
          animateItems: true,
          data: filteredData,
          isRight: true,
          key: 'receive-trade-desktop',
        })}
      </div>
    </div>
  );
}
