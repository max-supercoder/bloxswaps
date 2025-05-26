'use client';

import OfferTradeCard from '@web/src/components/trade/cards/OfferTradeCard';
import TradeGrid from '@web/src/components/trade/grids/TradeGrid';
import { useFilteredItems } from '@web/src/hooks/useFilteredItems';
import { useDeviceType } from '@web/src/hooks/useIsMobile';
import { useProductsStore } from '@web/src/stores/products';
import React, { useMemo } from 'react';

export default function ReceiveTrade() {
  const deviceType = useDeviceType();
  const isMobileOrTablet = deviceType === 'mobile' || deviceType === 'tablet';

  // Selectively subscribe to only the receive filters
  const { allReceiveItems } = useProductsStore();
  const receiveFilters = useProductsStore((state) => state.filters.receive);

  // Use the centralized hook for filtering
  const filteredData = useFilteredItems(allReceiveItems, receiveFilters);

  const offerCardProps = useMemo(
    () => ({
      body: 'Pick your dream MM2 items from the right to complete the trade.',
      isRight: true,
      subtitle: 'Choose the items you want to receive from our inventory.',
      title: 'You Receive',
    }),
    []
  );

  return (
    <div className="h-full flex-shrink-0 w-full flex flex-col overflow-hidden">
      {!isMobileOrTablet && (
        <div className="flex-shrink-0">
          <OfferTradeCard {...offerCardProps} />
        </div>
      )}
      <div className="flex-1 pt-2">
        {React.createElement(TradeGrid, {
          animateItems: true,
          data: filteredData,
          isRight: true,
          usedKey: `receive-trade-${deviceType}`,
        })}
      </div>
    </div>
  );
}
