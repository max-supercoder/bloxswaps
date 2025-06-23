import { InventoryItem } from '@web/src/@types/api.responses';
import { SortOption } from '@web/src/stores/products';
import { ItemRarity } from '@web/src/utils/constants';
import { useMemo } from 'react';

// Define the type for the filter arguments, mirroring the unexported Filter interface
export interface FilterInput {
  rarity: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
}

// Define the return type for the hook - REMOVED
/*
export interface FilteredItemsResult {
  filteredData: InventoryItem[];
  filteredHighestPrice: number;
}
*/

// Define the hook
export function useFilteredItems(
  items: InventoryItem[] | undefined | null,
  filters: FilterInput
): InventoryItem[] {
  // Return just the array now
  const filteredData = useMemo((): InventoryItem[] => {
    // Return just the array now
    if (!items || items.length === 0) {
      return []; // Return empty array
    }

    // Extract filter values
    const { rarity, searchQuery, price, sortBy } = filters;
    const hasRarityFilter = rarity && rarity.length > 0;
    const hasSearchFilter = searchQuery && searchQuery.trim() !== '';

    // --- REMOVED Max Price Calculation ---

    // Determine if the price filter is active (using the user's selected price range from store)
    // Max price comparison removed, just check if min > 0 or max > 0
    const hasPriceFilter = price && (price.min > 0 || price.max > 0);

    // Filter items based on ALL filters (including price)
    let finalFilteredData = items; // Start with all items

    if (hasRarityFilter || hasSearchFilter || hasPriceFilter) {
      finalFilteredData = items.filter((item): item is InventoryItem => {
        if (!item) return false;

        // Apply rarity filter
        if (hasRarityFilter && item.rarity) {
          if (item.chroma) {
            if (!rarity.includes(ItemRarity.CHROMA)) {
              return false;
            }
          } else {
            if (!rarity.includes(item.rarity)) {
              return false;
            }
          }
        }
        // Apply search filter
        if (hasSearchFilter) {
          const query = searchQuery.toLowerCase().trim();
          const title = (item.displayName || '').toLowerCase();
          const type = (item.type || '').toLowerCase();
          const itemRarity = (item.rarity || '').toLowerCase();
          if (!title.includes(query) && !type.includes(query) && !itemRarity.includes(query)) {
            return false;
          }
        }

        // Apply price filter if active
        if (hasPriceFilter) {
          let itemPrice: number | undefined;
          if (item.currentPrices) {
            if (typeof item.currentPrices.sellPrice === 'string') {
              itemPrice = parseFloat(item.currentPrices.sellPrice);
            } else if (typeof item.currentPrices.sellPrice === 'number') {
              itemPrice = item.currentPrices.sellPrice;
            }
          } else {
            itemPrice = 0;
          }

          if (typeof itemPrice === 'number' && !isNaN(itemPrice)) {
            // Check against store filter price range
            if (itemPrice < price.min || (price.max > 0 && itemPrice > price.max)) {
              return false; // Outside selected price range
            }
          } else {
            // If price filter is active but item price is not valid, exclude it.
            return false;
          }
        }

        return true; // Passed filters
      });
    }

    // Apply sorting if sortBy is provided
    if (sortBy && typeof sortBy.sortFn === 'function') {
      finalFilteredData = [...finalFilteredData].sort(sortBy.sortFn);
    }

    return finalFilteredData; // Return just the array
  }, [filters, items]);

  return filteredData;
}
