import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import { itemSeoName } from "@web/src/components/value-sheet/utils";
import { Decimal } from "decimal.js";

export type SortId =
  | "price_high"
  | "price_low"
  | "name_asc"
  | "name_desc"
  | "qty_high";

export const INVENTORY_PAGE_SIZE = 45;

export function sortItems(
  items: InventoryItemDetailsResponseDto[],
  sortId: SortId,
): InventoryItemDetailsResponseDto[] {
  return [...items].sort((a, b) => {
    switch (sortId) {
      case "price_high": {
        const pa = new Decimal(a.currentPrices?.sellPrice ?? 0);
        const pb = new Decimal(b.currentPrices?.sellPrice ?? 0);
        return pb.comparedTo(pa);
      }
      case "price_low": {
        const pa = new Decimal(a.currentPrices?.sellPrice ?? 0);
        const pb = new Decimal(b.currentPrices?.sellPrice ?? 0);
        return pa.comparedTo(pb);
      }
      case "name_asc":
        return itemSeoName(a).localeCompare(itemSeoName(b));
      case "name_desc":
        return itemSeoName(b).localeCompare(itemSeoName(a));
      case "qty_high":
        return (b.userQuantity ?? 0) - (a.userQuantity ?? 0);
      default:
        return 0;
    }
  });
}

export function paginate<T>(items: T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / INVENTORY_PAGE_SIZE));
  // Clamp so ?page=99 describes the last page, not an empty one
  const clamped = Math.min(page, pageCount);
  const start = (clamped - 1) * INVENTORY_PAGE_SIZE;

  return {
    page: clamped,
    pageCount,
    start,
    items: items.slice(start, start + INVENTORY_PAGE_SIZE),
  };
}

// Server mirror of the client's initial view — default sort, no search filter —
// so the ItemList schema lists exactly the cards in the server HTML.
export function getPagedInventory(
  inventory: InventoryItemDetailsResponseDto[],
  page: number,
) {
  return paginate(sortItems(inventory, "price_high"), page);
}
