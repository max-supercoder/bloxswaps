"use client";

import { DAY_MS } from "@bloxswaps/common";
import type { ItemDetails } from "@bloxswaps/database";
import type { PriceHistoryPointResponseDto } from "@bloxswaps/dto";
import { useItemPriceHistory } from "@web/src/hooks/inventory/useItemPriceHistory";
import Decimal from "decimal.js";

export type RangeKey = "7D" | "30D" | "90D" | "1Y" | "ALL";

export const RANGE_OPTIONS: { key: RangeKey; days: number | undefined }[] = [
  { key: "7D", days: 7 },
  { key: "30D", days: 30 },
  { key: "90D", days: 90 },
  { key: "1Y", days: 365 },
  { key: "ALL", days: undefined },
];

// A custom calendar selection: inclusive day bounds at local midnight. Overrides
// the preset `days` window in both the price and volume charts when present.
export type DayWindow = { startMs: number; endMs: number };

export type ChartPoint = {
  ts: number;
  market: number;
  demand: number | null;
  demandScaled: number | null;
};

export type Stats = {
  low: number;
  high: number;
  first: number;
  last: number;
};

export type Derived = {
  series: ChartPoint[];
  stats: Stats;
  hasDemand: boolean;
};

const EMPTY_DERIVED: Derived = {
  series: [],
  stats: { low: 0, high: 0, first: 0, last: 0 },
  hasDemand: false,
};

/**
 * Slice the full history down to the requested day window, mirroring the
 * server's behavior: when no point falls on the window start, prepend the
 * last pre-window point stamped at `since` so the chart has a baseline.
 */
function sliceHistoryToRange(
  history: PriceHistoryPointResponseDto[],
  days: number | undefined,
): PriceHistoryPointResponseDto[] {
  if (days === undefined) return history;

  const now = new Date();
  const since = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days + 1,
  );
  const sinceMs = since.getTime();
  const windowed = history.filter(
    (p) => new Date(p.timestamp).getTime() >= sinceMs,
  );

  const [firstInWindow] = windowed;
  if (!firstInWindow || new Date(firstInWindow.timestamp).getTime() > sinceMs) {
    const before = history.at(-windowed.length - 1);
    if (before) return [{ ...before, timestamp: since }, ...windowed];
  }
  return windowed;
}

/**
 * Slice the full history to an explicit [start, end] day window (end inclusive).
 * Unlike `sliceHistoryToRange` the window can sit mid-series, so the baseline is
 * located by index rather than from the tail. Prepends the last pre-window point
 * stamped at the window start so the line has an edge value to anchor to.
 */
function sliceHistoryToWindow(
  history: PriceHistoryPointResponseDto[],
  { startMs, endMs }: DayWindow,
): PriceHistoryPointResponseDto[] {
  const untilMs = endMs + DAY_MS;
  const startIdx = history.findIndex(
    (p) => new Date(p.timestamp).getTime() >= startMs,
  );
  if (startIdx === -1) {
    const before = history.at(-1);
    return before ? [{ ...before, timestamp: new Date(startMs) }] : [];
  }

  let endIdx = startIdx - 1;
  for (let i = startIdx; i < history.length; i++) {
    const p = history[i];
    if (!p || new Date(p.timestamp).getTime() >= untilMs) break;
    endIdx = i;
  }
  const windowed =
    endIdx >= startIdx ? history.slice(startIdx, endIdx + 1) : [];

  const [firstInWindow] = windowed;
  const needsBaseline =
    !firstInWindow || new Date(firstInWindow.timestamp).getTime() > startMs;
  const before = history[startIdx - 1];
  if (needsBaseline && before) {
    return [{ ...before, timestamp: new Date(startMs) }, ...windowed];
  }
  return windowed;
}

function derive(points: PriceHistoryPointResponseDto[]): Derived {
  if (points.length === 0) return EMPTY_DERIVED;

  const base: ChartPoint[] = [];
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  let hasDemand = false;

  for (const p of points) {
    const market = new Decimal(p.marketPrice ?? 0).toNumber();
    const ts = p.timestamp ? new Date(p.timestamp).getTime() : 0;
    if (!Number.isFinite(ts) || !Number.isFinite(market)) continue;

    const demand =
      typeof p.demand === "number" && !Number.isNaN(p.demand) ? p.demand : null;
    if (demand !== null) hasDemand = true;

    if (market < low) low = market;
    if (market > high) high = market;

    base.push({
      ts,
      market,
      demand,
      demandScaled: null,
    });
  }

  if (base.length === 0) return EMPTY_DERIVED;

  base.sort((a, b) => a.ts - b.ts);

  // Map demand (0-10) onto the price axis so the dashed line sits at a
  // meaningful position relative to price, not an arbitrary [0,10] scale.
  const priceRange = high - low;
  if (priceRange > 0) {
    for (const point of base) {
      if (point.demand !== null) {
        point.demandScaled = low + (point.demand / 10) * priceRange;
      }
    }
  }

  const firstPoint = base[0];
  const lastPoint = base[base.length - 1];
  if (!firstPoint || !lastPoint) return EMPTY_DERIVED;
  const first = firstPoint.market;
  const last = lastPoint.market;

  // Extend the last known price as a flat line up to "now" so the chart
  // doesn't render as a single dot when no snapshots fall inside the window.
  const now = Date.now();
  const series =
    lastPoint.ts < now - 60_000 ? [...base, { ...lastPoint, ts: now }] : base;

  return {
    series,
    stats: { low, high, first, last },
    hasDemand,
  };
}

export type PriceMetrics = Derived & {
  isLoading: boolean;
  displayPrice: number;
  referencePrice: number;
  hasDelta: boolean;
  deltaPct: number;
  deltaDirection: "up" | "down";
};

/**
 * Shared hook driving the modal's hero block AND the chart card.
 *
 * Two modes:
 * - `priceHistory` provided → slice locally for the active range, no network.
 *   Used by the detail page which prefetches the full series on the server.
 * - `priceHistory` omitted → fetch per-range via TanStack Query.
 *   Used by the modal, which opens for arbitrary items not pre-fetched.
 *
 * `customRange` overrides the preset window with explicit day bounds — only
 * honoured in local mode, since it slices the full prefetched series.
 */
export function usePriceMetrics(
  itemId: ItemDetails["id"] | null,
  range: RangeKey,
  currentPrice: Decimal | number | string | null | undefined,
  enabled = true,
  priceHistory?: PriceHistoryPointResponseDto[],
  customRange?: DayWindow,
): PriceMetrics {
  const days = RANGE_OPTIONS.find((r) => r.key === range)?.days;
  const hasLocalHistory = priceHistory !== undefined;

  const { data: fetched, isLoading } = useItemPriceHistory(
    itemId,
    days,
    enabled && !hasLocalHistory,
  );

  const prices = hasLocalHistory
    ? customRange
      ? sliceHistoryToWindow(priceHistory, customRange)
      : sliceHistoryToRange(priceHistory, days)
    : fetched;

  const derived = prices ? derive(prices) : EMPTY_DERIVED;

  const liveNum =
    currentPrice != null &&
    !(currentPrice instanceof Decimal && currentPrice.isNaN())
      ? new Decimal(currentPrice).toNumber()
      : null;
  const displayPrice =
    liveNum != null && Number.isFinite(liveNum) ? liveNum : derived.stats.last;
  const referencePrice = derived.stats.first;
  const hasDelta =
    referencePrice > 0 &&
    displayPrice > 0 &&
    Math.abs(displayPrice - referencePrice) > 0.0001;
  const deltaPct = hasDelta
    ? ((displayPrice - referencePrice) / referencePrice) * 100
    : 0;
  const deltaDirection: "up" | "down" = deltaPct >= 0 ? "up" : "down";

  return {
    ...derived,
    isLoading,
    displayPrice,
    referencePrice,
    hasDelta,
    deltaPct,
    deltaDirection,
  };
}

export function formatPercent(pct: number) {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(pct >= 100 || pct <= -100 ? 0 : 1)}%`;
}
