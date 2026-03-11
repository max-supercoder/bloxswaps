import type { InventoryItem } from "@web/src/@types/api.responses";
import type { SortOption } from "@web/src/stores/productFilters";
import { ItemRarity } from "@web/src/utils/constants";
import Decimal from "decimal.js";
import { useMemo } from "react";

// Define the type for the filter arguments, mirroring the unexported Filter interface
export interface FilterInput {
  rarity: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
  type: string[];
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
  filters: FilterInput,
  options?: { priceField?: "sellPrice" | "buyPrice" },
): InventoryItem[] {
  // Return just the array now
  const filteredData = useMemo((): InventoryItem[] => {
    // Return just the array now
    if (!items || items.length === 0) {
      return []; // Return empty array
    }

    // Extract filter values
    const { rarity, searchQuery, price, sortBy, type } = filters;
    const priceField = options?.priceField ?? "sellPrice";
    const hasRarityFilter = rarity && rarity.length > 0;
    const hasTypeFilter = type && type.length > 0;
    const hasSearchFilter = searchQuery && searchQuery.trim() !== "";

    // --- REMOVED Max Price Calculation ---

    // Determine if the price filter is active (using the user's selected price range from store)
    // Max price comparison removed, just check if min > 0 or max > 0
    const hasPriceFilter = price && (price.min > 0 || price.max > 0);

    // Filter items based on ALL filters (including price)
    let finalFilteredData = items; // Start with all items

    if (hasRarityFilter || hasSearchFilter || hasPriceFilter || hasTypeFilter) {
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
          const title = (item.displayName || "").toLowerCase();
          const type = (item.type || "").toLowerCase();
          const itemRarity = (item.rarity || "").toLowerCase();
          if (
            !title.includes(query) &&
            !type.includes(query) &&
            !itemRarity.includes(query)
          ) {
            return false;
          }
        }

        // Apply price filter if active
        if (hasPriceFilter) {
          // Build Decimal representations
          const minD = new Decimal(price?.min ?? 1);
          const maxD = new Decimal(price?.max ?? 1);

          // Resolve item price from the chosen field
          let itemPriceD = new Decimal(1);
          if (item.currentPrices) {
            const raw = item.currentPrices[priceField];
            // Decimal can take number or string directly; fall back to 0 if falsy
            try {
              itemPriceD = new Decimal(raw ?? 1);
            } catch {
              itemPriceD = new Decimal(1);
            }
          }

          // Apply comparisons using Decimal
          if (itemPriceD.lt(minD)) return false;
          if (maxD.gt(0) && itemPriceD.gt(maxD)) return false;
        }

        // Apply type filter
        if (hasTypeFilter) {
          if (!item.type || !type.includes(item.type)) {
            return false;
          }
        }

        return true; // Passed filters
      });
    }

    // Apply sorting if sortBy is provided
    if (sortBy && typeof sortBy.sortFn === "function") {
      finalFilteredData = [...finalFilteredData].sort(sortBy.sortFn);
    }

    return finalFilteredData; // Return just the array
  }, [filters, items, options?.priceField]);

  return filteredData;
}
