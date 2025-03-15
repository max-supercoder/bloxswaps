import OfferTradeCard from '@web/src/components/trade/OfferTradeCard';
import { data } from '@web/src/data/mockData';
import { useProductsStore } from '@web/src/stores/products';
import { useMemo } from 'react';

import TradeGrid from './TradeGrid';

export default function ReceiveTrade() {
  // Selectively subscribe to only the receive filters
  const receiveFilters = useProductsStore((state) => state.filters.receive);

  // Filtering logic
  const filteredData = useMemo(() => {
    // For safety, check if data exists
    if (!data || data.length === 0) {
      return [];
    }

    // Extract filter values
    const { rarity, searchQuery, price, sortBy } = receiveFilters;
    const hasRarityFilter = rarity && rarity.length > 0;
    const hasSearchFilter = searchQuery && searchQuery.trim() !== '';

    // For price filter, only consider it active if min > 0 or max < default max (100)
    // This helps ensure items are shown initially
    const hasPriceFilter = price && (price.min > 0 || (price.max < 100 && price.max > 0));

    // Filter items
    let result = data;

    // If filters are applied, filter the data
    if (hasRarityFilter || hasSearchFilter || hasPriceFilter) {
      result = data.filter((item) => {
        // Skip items without proper data
        if (!item || !item.item) return false;

        // Apply rarity filter if active
        if (hasRarityFilter && !rarity.includes(item.item.rarity)) {
          return false;
        }

        // Apply search filter if active
        if (hasSearchFilter) {
          // Safely access and normalize search fields
          const query = searchQuery.toLowerCase().trim();
          const title = (item.item.title || '').toLowerCase();
          const type = (item.item.type || '').toLowerCase();
          const rarity = (item.item.rarity || '').toLowerCase();

          // Check if any field contains the search query
          if (!title.includes(query) && !type.includes(query) && !rarity.includes(query)) {
            return false;
          }
        }

        // Apply price filter if active
        if (hasPriceFilter && typeof item.item.price === 'number') {
          const itemPrice = item.item.price;
          // Filter out items outside the price range
          if (itemPrice < price.min || (price.max > 0 && itemPrice > price.max)) {
            return false;
          }
        }

        // Item passed all active filters
        return true;
      });
    }

    // Apply sorting if sortBy is provided
    if (sortBy && sortBy.sortFn) {
      result = [...result].sort(sortBy.sortFn);
    }

    return result;
  }, [receiveFilters, data]);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 hidden lg:flex">
        <OfferTradeCard
          body="Pick your dream MM2 items from the right to complete the trade."
          isRight={true}
          subtitle="Choose the items you want to receive from our inventory."
          title="Your Receive"
        />
      </div>
      <div className="flex-1 pt-2">
        <TradeGrid animateItems={true} data={filteredData} isRight={true} />
      </div>
    </div>
  );
}
