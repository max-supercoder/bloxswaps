import { DAY_MS } from "@bloxswaps/common";
import { Decimal } from "decimal.js";

export type InventoryValuePoint = {
  timestamp: number;
  value: number;
  items: number;
};

// Shaped from the player's current totals, not measured — see PREVIEW_VALUE_HISTORY.
// Deterministic so a re-render never reshuffles the line.
export function buildInventoryHistory(
  currentValue: Decimal.Value,
  currentItems: number,
  days: number,
  now: number,
): InventoryValuePoint[] {
  const endValue = new Decimal(currentValue).toNumber();

  return Array.from({ length: days + 1 }, (_, index) => {
    const progress = index / days;
    const drift = 0.82 + 0.18 * progress;
    const wave = 1 + 0.025 * Math.sin(progress * Math.PI * 3);

    return {
      timestamp: now - (days - index) * DAY_MS,
      value: Math.round(endValue * drift * wave * 100) / 100,
      items: Math.round(currentItems * (0.9 + 0.1 * progress)),
    };
  });
}
