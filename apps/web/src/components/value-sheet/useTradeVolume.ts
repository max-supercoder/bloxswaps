"use client";

import { DAY_MS } from "@bloxswaps/common";
import type { ItemDetails } from "@bloxswaps/database";
import type { TradeVolumePointResponseDto } from "@bloxswaps/dto";
import { useItemTradeVolume } from "@web/src/hooks/inventory/useItemTradeVolume";
import { MAX_STAT_DAYS } from "@web/src/lib/api/stats";
import {
  type DayWindow,
  RANGE_OPTIONS,
  type RangeKey,
} from "./usePriceMetrics";

export type VolumeGranularity = "day" | "week" | "month";

export type VolumePoint = {
  ts: number;
  buys: number;
  sells: number;
};

export type TradeVolumeMetrics = {
  series: VolumePoint[];
  isLoading: boolean;
  hasVolume: boolean;
  granularity: VolumeGranularity;
};

const EMPTY: TradeVolumeMetrics = {
  series: [],
  isLoading: false,
  hasVolume: false,
  granularity: "day",
};

// Keep bars readable by widening the bucket as the span grows: daily up to a
// month, weekly up to ~6 months, monthly beyond. Mirrors how the 7D view looks.
function pickGranularity(spanDays: number): VolumeGranularity {
  if (spanDays <= 31) return "day";
  if (spanDays <= 183) return "week";
  return "month";
}

// Snap a timestamp to the start of its day/week(Mon)/month, in local time so
// it lines up with how the axis ticks render.
function bucketStart(ts: number, granularity: VolumeGranularity): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  if (granularity === "week") {
    const mondayOffset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - mondayOffset);
  } else if (granularity === "month") {
    d.setDate(1);
  }
  return d.getTime();
}

function bucketize(
  points: VolumePoint[],
  granularity: VolumeGranularity,
): VolumePoint[] {
  if (granularity === "day") return points;

  const buckets = new Map<number, VolumePoint>();
  for (const p of points) {
    const ts = bucketStart(p.ts, granularity);
    const existing = buckets.get(ts);
    if (existing) {
      existing.buys += p.buys;
      existing.sells += p.sells;
    } else {
      buckets.set(ts, { ts, buys: p.buys, sells: p.sells });
    }
  }
  return [...buckets.values()].sort((a, b) => a.ts - b.ts);
}

/**
 * Daily buy/sell counts for the volume chart. Mirrors `usePriceMetrics`:
 * - `tradeVolume` provided → slice the full series locally (detail page SSR).
 * - omitted → fetch the item's full series once via TanStack Query, then slice
 *   each range locally — switching ranges never hits the network.
 *
 * Every range drops the zero-filled lead-in before the item's first trade, then
 * buckets the remaining series by day/week/month based on its span. This keeps
 * the window from collapsing into dead space (an empty year on 1Y) or a single
 * monthly bar when the item has less history than the selected range.
 * "ALL" maps to the full MAX_STAT_DAYS window (the backend defaults an
 * unbounded request to 30 days).
 */
export function useTradeVolume(
  itemId: ItemDetails["id"] | null,
  range: RangeKey,
  enabled = true,
  tradeVolume?: TradeVolumePointResponseDto[],
  customRange?: DayWindow,
): TradeVolumeMetrics {
  const days =
    RANGE_OPTIONS.find((r) => r.key === range)?.days ?? MAX_STAT_DAYS;
  const hasLocal = tradeVolume !== undefined;

  // One fetch of the full series per item; every range is sliced from it below.
  const { data: fetched, isLoading } = useItemTradeVolume(
    itemId,
    enabled && !hasLocal,
  );

  const full = hasLocal ? tradeVolume : fetched;
  if (!full) return { ...EMPTY, isLoading };

  // A custom calendar window slices by snapped local day so the bounds line up
  // with how each bar is bucketed below; otherwise take the preset day tail.
  const windowed = customRange
    ? full.filter((p) => {
        const dayMs = bucketStart(new Date(p.date).getTime(), "day");
        return dayMs >= customRange.startMs && dayMs <= customRange.endMs;
      })
    : full.slice(-days);

  let daily: VolumePoint[] = windowed.map((p) => ({
    ts: new Date(p.date).getTime(),
    buys: p.buys,
    sells: p.sells,
  }));

  // Drop the zero-filled days before the item's first trade so real bars fill
  // the width — no empty months on 1Y, no lone bar. The right edge stays at now.
  const firstActive = daily.findIndex((p) => p.buys > 0 || p.sells > 0);
  if (firstActive > 0) daily = daily.slice(firstActive);

  const hasVolume = daily.some((p) => p.buys > 0 || p.sells > 0);
  if (!hasVolume) return { ...EMPTY, isLoading };

  const firstTs = daily[0]?.ts ?? 0;
  const lastTs = daily[daily.length - 1]?.ts ?? firstTs;
  const spanDays =
    daily.length > 1 ? Math.round((lastTs - firstTs) / DAY_MS) + 1 : 1;
  const granularity = pickGranularity(spanDays);
  const series = bucketize(daily, granularity);

  return { series, isLoading, hasVolume, granularity };
}
