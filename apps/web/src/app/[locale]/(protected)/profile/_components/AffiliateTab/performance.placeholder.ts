/**
 * Placeholder series for the affiliate performance chart. There is no
 * `/affiliate/performance` endpoint yet — delete this file and feed
 * `PerformanceCard` from the real query once the API lands.
 */

export const PERFORMANCE_RANGES = ["7D", "30D", "3M", "1Y"] as const;

export type PerformanceRange = (typeof PERFORMANCE_RANGES)[number];

export interface PerformancePoint {
  label: string;
  income: number;
  registrations: number;
}

export interface PerformanceSeries {
  points: PerformancePoint[];
  income: number;
  tradesPerDay: number;
  users: number;
}

const POINTS_PER_RANGE: Record<PerformanceRange, number> = {
  "7D": 7,
  "30D": 10,
  "3M": 12,
  "1Y": 12,
};

const DAYS_PER_RANGE: Record<PerformanceRange, number> = {
  "7D": 1,
  "30D": 3,
  "3M": 8,
  "1Y": 30,
};

/** Fixed anchor so the server and the client render identical labels. */
const ANCHOR = Date.UTC(2026, 7, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

/** Deterministic 0-1 noise — stands in for real variance without Math.random. */
const noise = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

export function buildPerformanceSeries(
  range: PerformanceRange,
  locale: string,
): PerformanceSeries {
  const count = POINTS_PER_RANGE[range];
  const step = DAYS_PER_RANGE[range];
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  const points = Array.from({ length: count }, (_, index) => {
    const seed = index + PERFORMANCE_RANGES.indexOf(range) * 100;
    const growth = 2400 + (index / (count - 1)) * 5600;

    return {
      label: format.format(new Date(ANCHOR + index * step * DAY_MS)),
      income: Math.round(growth + noise(seed) * 1400),
      registrations: Math.round(40 + noise(seed + 7) * 160),
    };
  });

  return {
    points,
    income: points.reduce((total, point) => total + point.income, 0),
    tradesPerDay: Math.round(
      points.reduce((total, point) => total + point.registrations, 0) /
        points.length,
    ),
    users: points.reduce((total, point) => total + point.registrations, 0),
  };
}
