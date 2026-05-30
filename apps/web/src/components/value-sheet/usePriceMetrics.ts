"use client";

import type { PriceHistoryPointResponseDto } from "@bloxswaps/dto";
import { useItemPriceHistory } from "@web/src/hooks/inventory/useItemPriceHistory";
import Decimal from "decimal.js";
import { useMemo } from "react";

export type RangeKey = "7D" | "30D" | "90D" | "1Y" | "ALL";

export const RANGE_OPTIONS: { key: RangeKey; days: number | undefined }[] = [
  { key: "7D", days: 7 },
  { key: "30D", days: 30 },
  { key: "90D", days: 90 },
  { key: "1Y", days: 365 },
  { key: "ALL", days: undefined },
];

export type ChartPoint = {
  ts: number;
  market: number;
  buy: number;
  sell: number;
  sellSpread: number;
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

function derive(points: PriceHistoryPointResponseDto[]): Derived {
  if (points.length === 0) return EMPTY_DERIVED;

  const base: ChartPoint[] = [];
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  let hasDemand = false;

  for (const p of points) {
    const market = new Decimal(p.marketPrice ?? 0).toNumber();
    const buy = new Decimal(p.buyPrice ?? 0).toNumber();
    const sell = new Decimal(p.sellPrice ?? 0).toNumber();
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
      buy,
      sell,
      sellSpread: Math.max(0, sell - buy),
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
 * Both consumers call this with the same `itemId` + `range`; TanStack Query
 * dedupes the fetch and useMemo dedupes the derive.
 */
export function usePriceMetrics(
  itemId: string | null,
  range: RangeKey,
  currentPrice: Decimal | number | string | null | undefined,
  enabled = true,
): PriceMetrics {
  const days = RANGE_OPTIONS.find((r) => r.key === range)?.days;
  const { data: prices, isLoading } = useItemPriceHistory(
    itemId,
    days,
    enabled,
  );

  const derived = useMemo(
    () => (prices ? derive(prices) : EMPTY_DERIVED),
    [prices],
  );

  const liveNum =
    currentPrice != null &&
    !(currentPrice instanceof Decimal && (currentPrice as Decimal).isNaN())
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
