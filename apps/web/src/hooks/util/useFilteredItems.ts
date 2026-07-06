import type { SortableItem, SortOption } from "@web/src/stores/productFilters";
import { ItemRarity } from "@web/src/utils/constants";
import Decimal from "decimal.js";
import { useMemo } from "react";

export interface FilterInput {
  rarity: string[];
  seasons: string[];
  price: { min: number; max: number };
  searchQuery: string;
  sortBy: SortOption;
  type: string[];
}

export function useFilteredItems<T extends SortableItem>(
  items: T[] | undefined | null,
  filters: FilterInput,
  options?: { priceField?: "sellPrice" | "buyPrice" },
): T[] {
  const filteredData = useMemo((): T[] => {
    if (!items || items.length === 0) return [];

    const { rarity, seasons, searchQuery, price, sortBy, type } = filters;
    const priceField = options?.priceField ?? "sellPrice";
    const hasRarityFilter = rarity && rarity.length > 0;
    const hasSeasonFilter = seasons && seasons.length > 0;
    const hasTypeFilter = type && type.length > 0;
    const hasSearchFilter = searchQuery && searchQuery.trim() !== "";
    const hasPriceFilter = price && (price.min > 0 || price.max > 0);

    let finalFilteredData = items;

    if (
      hasRarityFilter ||
      hasSeasonFilter ||
      hasSearchFilter ||
      hasPriceFilter ||
      hasTypeFilter
    ) {
      finalFilteredData = items.filter((item): item is T => {
        if (!item) return false;

        // Rarity and seasonal event share the item's `rarity` field, so combine
        // them as a union — an item matches when it satisfies either selection.
        if ((hasRarityFilter || hasSeasonFilter) && item.rarity) {
          const itemRarity = item.chroma ? ItemRarity.CHROMA : item.rarity;
          const matchesRarity = hasRarityFilter && rarity.includes(itemRarity);
          const matchesSeason =
            hasSeasonFilter && !item.chroma && seasons.includes(item.rarity);
          if (!matchesRarity && !matchesSeason) {
            return false;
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
