"use client";

import type { TradeVolumePointResponseDto } from "@bloxswaps/dto";
import { useItemTradeVolume } from "@web/src/hooks/inventory/useItemTradeVolume";
import { MAX_STAT_DAYS } from "@web/src/lib/api/stats";
import { RANGE_OPTIONS, type RangeKey } from "./usePriceMetrics";

export type VolumePoint = {
  ts: number;
  buys: number;
  sells: number;
};

export type TradeVolumeMetrics = {
  series: VolumePoint[];
  isLoading: boolean;
  hasVolume: boolean;
};

const EMPTY: TradeVolumeMetrics = {
  series: [],
  isLoading: false,
  hasVolume: false,
};

/**
 * Daily buy/sell counts for the volume chart. Mirrors `usePriceMetrics`:
 * - `tradeVolume` provided → slice the full series locally (detail page SSR).
 * - omitted → fetch the active range via TanStack Query (modal + detail page).
 *
 * "ALL" maps to the full MAX_STAT_DAYS window since the backend defaults an
 * unbounded request to 30 days.
 */
export function useTradeVolume(
  itemId: string | null,
  range: RangeKey,
  enabled = true,
  tradeVolume?: TradeVolumePointResponseDto[],
): TradeVolumeMetrics {
  const days =
    RANGE_OPTIONS.find((r) => r.key === range)?.days ?? MAX_STAT_DAYS;
  const hasLocal = tradeVolume !== undefined;

  const { data: fetched, isLoading } = useItemTradeVolume(
    itemId,
    days,
    enabled && !hasLocal,
  );

  const points = hasLocal ? tradeVolume.slice(-days) : fetched;
  if (!points) return { ...EMPTY, isLoading };

  const series: VolumePoint[] = points.map((p) => ({
    ts: new Date(p.date).getTime(),
    buys: p.buys,
    sells: p.sells,
  }));
  const hasVolume = series.some((p) => p.buys > 0 || p.sells > 0);

  return { series, isLoading, hasVolume };
}
