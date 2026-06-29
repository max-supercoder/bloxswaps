"use client";

import type {
  PriceHistoryPointResponseDto,
  TradeVolumePointResponseDto,
} from "@bloxswaps/dto";
import { Checkbox, cn, Label } from "@heroui/react";
import type Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import ChartRangeCalendar from "./ChartRangeCalendar";
import {
  type DayWindow,
  RANGE_OPTIONS,
  type RangeKey,
  usePriceMetrics,
} from "./usePriceMetrics";
import { useTradeVolume, type VolumeGranularity } from "./useTradeVolume";

type View = "VALUE" | "VOLUME";

const VIEW_OPTIONS: View[] = ["VALUE", "VOLUME"];

function formatTick(ts: number) {
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatHoverDate(ts: number) {
  const d = new Date(ts);
  const day = d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
  const time = d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${day} ${time}`;
}

function formatAxisValue(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${value.toLocaleString()}`;
  return `${value}`;
}

// Volume buckets span a day/week/month — keep ticks terse (the tooltip carries
// the full, disambiguated label).
function formatVolumeTick(ts: number, granularity: VolumeGranularity) {
  const d = new Date(ts);
  if (granularity === "month") {
    return d.toLocaleDateString(undefined, { month: "short" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatVolumeHoverDate(ts: number, granularity: VolumeGranularity) {
  const d = new Date(ts);
  if (granularity === "month") {
    return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }
  if (granularity === "week") {
    const end = new Date(ts);
    end.setDate(end.getDate() + 6);
    const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
    return `${d.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`;
  }
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

// Token-resolving colors for SVG attributes that need a real color string.
// Recharts forwards these as SVG attrs; modern browsers resolve var() at paint.
const COLOR_SUCCESS = "var(--danger)";
const COLOR_DANGER = "var(--success)";
const COLOR_WARNING = "var(--warning)";
// Volume bars: green = items we bought, red = items we sold.
const COLOR_VOLUME_BUY = "var(--success)";
const COLOR_VOLUME_SELL = "var(--danger)";
const COLOR_GRID = "color-mix(in oklab, var(--separator) 70%, transparent)";
const COLOR_CROSSHAIR = "color-mix(in oklab, var(--muted) 60%, transparent)";
const COLOR_AXIS_TICK = "color-mix(in oklab, var(--muted) 90%, transparent)";

function CrosshairCursor({
  points,
  top = 0,
  height = 0,
}: {
  points?: Array<{ x: number; y: number }>;
  top?: number;
  height?: number;
}) {
  const cursor = points?.[0];
  if (!cursor) return null;
  return (
    <line
      pointerEvents="none"
      x1={cursor.x}
      x2={cursor.x}
      y1={top}
      y2={top + height}
      stroke={COLOR_CROSSHAIR}
      strokeWidth={1}
      strokeDasharray="3 3"
    />
  );
}

function ActiveDotWithGuide({
  cx,
  cy,
  color,
}: {
  cx?: number;
  cy?: number;
  color: string;
}) {
  if (cx == null || cy == null) return null;
  return (
    <g pointerEvents="none">
      <line
        x1={-9999}
        x2={9999}
        y1={cy}
        y2={cy}
        stroke={COLOR_CROSSHAIR}
        strokeWidth={1}
        strokeDasharray="3 3"
      />
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill={color}
        stroke="var(--overlay)"
        strokeWidth={2}
      />
    </g>
  );
}

type TooltipPoint = {
  ts: number;
  market?: number;
  demand?: number | null;
  buys?: number;
  sells?: number;
};

function ChartTooltip({
  active,
  payload,
  view,
  showDemand,
  demandLabel,
  buyLabel,
  sellLabel,
  volumeGranularity,
}: {
  active?: boolean;
  payload?: Array<{ payload: TooltipPoint }>;
  view: View;
  showDemand: boolean;
  demandLabel: string;
  buyLabel: string;
  sellLabel: string;
  volumeGranularity: VolumeGranularity;
}) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  return (
    <div className="rounded-md border border-border bg-surface-tertiary px-2.5 py-1.5 text-[11px] tabular-nums text-foreground">
      <div className="text-muted">
        {view === "VALUE"
          ? formatHoverDate(point.ts)
          : formatVolumeHoverDate(point.ts, volumeGranularity)}
      </div>
      {view === "VALUE" ? (
        <>
          <div className="mt-0.5 font-semibold">
            {(point.market ?? 0).toLocaleString()}
          </div>
          {showDemand && point.demand != null && (
            <div className="mt-0.5" style={{ color: COLOR_WARNING }}>
              {demandLabel} {point.demand}/10
            </div>
          )}
        </>
      ) : (
        <div className="mt-0.5 flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: COLOR_VOLUME_BUY }}
            />
            <span className="text-muted">{buyLabel}</span>
            <span className="ms-auto font-semibold">
              {(point.buys ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: COLOR_VOLUME_SELL }}
            />
            <span className="text-muted">{sellLabel}</span>
            <span className="ms-auto font-semibold">
              {(point.sells ?? 0).toLocaleString()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// Fading hairline divider. `axis="x"` → horizontal across full width;
// `axis="y"` → vertical, centered, scaled to ~70% of parent height.
function FadingDivider({
  axis,
  className,
}: {
  axis: "x" | "y";
  className?: string;
}) {
  const base =
    axis === "x"
      ? "h-px w-full"
      : "absolute top-1/2 -translate-y-1/2 w-px h-3/4";
  const gradient =
    axis === "x"
      ? "linear-gradient(to right, transparent, var(--separator) 12%, var(--separator) 88%, transparent)"
      : "linear-gradient(to bottom, transparent, var(--separator) 18%, var(--separator) 82%, transparent)";
  return (
    <span
      aria-hidden="true"
      className={cn(base, className)}
      style={{ background: gradient }}
    />
  );
}

function StatCell({
  label,
  value,
  divider = false,
}: {
  label: string;
  value: string;
  divider?: boolean;
}) {
  return (
    <div className="relative flex flex-col gap-1.5 px-3 py-1">
      {divider && <FadingDivider axis="y" className="inset-s-0" />}
      <div className="text-[10px] font-semibold uppercase tracking-widest text-muted/90">
        {label}
      </div>
      <div className="text-base font-semibold leading-none tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}

function StatsRow({
  lowLabel,
  highLabel,
  nowLabel,
  low,
  high,
  now,
}: {
  lowLabel: string;
  highLabel: string;
  nowLabel: string;
  low: string;
  high: string;
  now: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <FadingDivider axis="x" />
      <dl className="grid grid-cols-3">
        <StatCell label={lowLabel} value={low} />
        <StatCell label={highLabel} value={high} divider />
        <StatCell label={nowLabel} value={now} divider />
      </dl>
    </div>
  );
}

// Cold-start placeholder — faint, varied bars read as a loading chart and
// avoid the layout jump a centered spinner causes. Heights are unique so they
// double as stable keys.
const SKELETON_BAR_HEIGHTS = [42, 68, 54, 86, 38, 64, 76, 50, 90, 60, 34, 80];

function ChartSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-full items-end gap-2 px-2 pt-2 pb-6"
    >
      {SKELETON_BAR_HEIGHTS.map((h, i) => (
        <div
          key={h}
          className="flex-1 animate-pulse rounded-t bg-white/5"
          style={{ height: `${h}%`, animationDelay: `${i * 60}ms` }}
        />
      ))}
    </div>
  );
}

type Props = {
  itemId: string | null;
  enabled?: boolean;
  /** Render a title above the controls (e.g. "PRICE HISTORY"). */
  title?: string;
  className?: string;
  chartHeightClassName?: string;
  currentPrice?: Decimal | number | string | null;
  /** Skip the trailing Low / High / Current stats row when the parent renders its own. */
  hideStats?: boolean;
  /**
   * Flush layout for embedding inside an already-elevated container (e.g. a modal).
   * Drops the outer card chrome; the parent owns the price/delta hero.
   */
  flush?: boolean;
  /**
   * Controlled range. When provided, the parent owns the time-range state
   * (used by the modal so its hero delta tracks the same range as the chart).
   * When omitted the component manages its own range internally.
   */
  range?: RangeKey;
  onRangeChange?: (range: RangeKey) => void;
  /**
   * Full price history for the item. When provided, all range views are
   * derived locally and the card makes no network calls. Omit (e.g. inside
   * the modal which opens for arbitrary items) to fall back to per-range
   * fetching via TanStack Query.
   */
  priceHistory?: PriceHistoryPointResponseDto[];
  /**
   * Full daily trade-volume series for the item. When provided the VOLUME view
   * slices it locally (no network); omit to fetch per-range via TanStack Query
   * once the VOLUME tab is opened.
   */
  tradeVolume?: TradeVolumePointResponseDto[];
};

export default function PriceHistoryCard({
  itemId,
  enabled = true,
  title,
  className,
  chartHeightClassName = "h-52",
  currentPrice,
  hideStats = false,
  flush = false,
  range: controlledRange,
  onRangeChange,
  priceHistory,
  tradeVolume,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAILS");
  const [internalRange, setInternalRange] = useState<RangeKey>("ALL");
  const range = controlledRange ?? internalRange;
  const setRange = onRangeChange ?? setInternalRange;
  const [view, setView] = useState<View>("VALUE");
  const [showDemand, setShowDemand] = useState(false);
  const [customRange, setCustomRange] = useState<DayWindow | null>(null);

  const { series, stats, hasDemand, isLoading, displayPrice } = usePriceMetrics(
    itemId,
    range,
    currentPrice,
    enabled,
    priceHistory,
    customRange ?? undefined,
  );

  const {
    series: volumeSeries,
    isLoading: volumeLoading,
    hasVolume,
    granularity: volumeGranularity,
  } = useTradeVolume(
    itemId,
    range,
    enabled && view === "VOLUME",
    tradeVolume,
    customRange ?? undefined,
  );

  // The calendar slices the full prefetched series, so it only applies when the
  // active view has one locally (the detail page); the modal fetches per-range.
  const localSeries = view === "VALUE" ? priceHistory : tradeVolume;
  const showRangeCalendar = itemId !== null && localSeries !== undefined;

  // Bound the picker to the days the active view actually carries: price history
  // runs all-time, volume is capped at the zero-filled MAX_STAT_DAYS window.
  const calendarMax = new Date();
  const firstTimestamp =
    view === "VALUE" ? priceHistory?.[0]?.timestamp : tradeVolume?.[0]?.date;
  const calendarMin = firstTimestamp ? new Date(firstTimestamp) : calendarMax;

  const selectPreset = (key: RangeKey) => {
    setRange(key);
    setCustomRange(null);
  };

  // Trend-semantic line color: rising series renders green, falling renders
  // red. Avoids the prior "all-red line on a rising market" mismatch.
  const trendUp =
    stats.last > 0 && stats.first > 0 ? stats.last >= stats.first : true;
  const lineColor = trendUp ? COLOR_SUCCESS : COLOR_DANGER;

  const rangeControl = (
    <div className="inline-flex items-center gap-2">
      <div
        role="tablist"
        aria-label="Time range"
        className="inline-flex items-center gap-0.5 rounded-lg bg-surface/60 p-1 ring-1 ring-inset ring-border/80"
      >
        {RANGE_OPTIONS.map(({ key }) => {
          // A custom range deselects every preset so the row reads unambiguously.
          const active = customRange === null && range === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectPreset(key)}
              className={cn(
                "relative min-w-11 cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                active
                  ? "bg-surface-tertiary text-foreground shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
                  : "text-muted hover:text-foreground",
              )}
            >
              {key === "ALL" ? t("ALL") : key}
            </button>
          );
        })}
      </div>

      {showRangeCalendar && (
        <ChartRangeCalendar
          value={customRange}
          onChange={setCustomRange}
          minDate={calendarMin}
          maxDate={calendarMax}
          label={t("CUSTOM_RANGE")}
          chooseLabel={t("CHOOSE_DATES")}
          clearLabel={t("CLEAR_RANGE")}
        />
      )}
    </div>
  );

  const viewControl = (
    <div
      role="tablist"
      aria-label="Chart view"
      className="inline-flex items-center gap-4"
    >
      {VIEW_OPTIONS.map((key) => {
        const active = view === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setView(key)}
            className={cn(
              "relative cursor-pointer py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              active
                ? "text-foreground"
                : "text-muted/80 hover:text-foreground",
            )}
          >
            {t(key)}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground transition-opacity",
                active ? "opacity-100" : "opacity-0",
              )}
            />
          </button>
        );
      })}
    </div>
  );

  const demandActive = showDemand && hasDemand;
  const demandControl = (
    <Checkbox
      id="demand-toggle"
      variant="secondary"
      isSelected={demandActive}
      isDisabled={!hasDemand}
      onChange={setShowDemand}
      className={cn("items-center gap-1.5", !hasDemand && "opacity-40")}
    >
      <Checkbox.Control className="size-3.5 border-warning data-[selected=true]:border-warning before:bg-warning">
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Content>
        <Label
          htmlFor="demand-toggle"
          className={cn(
            "cursor-pointer text-[11px] font-semibold uppercase tracking-wider transition-colors",
            !hasDemand && "cursor-not-allowed",
            demandActive
              ? "text-foreground"
              : "text-muted/80 hover:text-foreground",
          )}
        >
          {t("DEMAND")}
        </Label>
      </Checkbox.Content>
    </Checkbox>
  );

  const volumeLegend = (
    <div className="flex items-center gap-3 text-[11px] text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: COLOR_VOLUME_BUY }}
        />
        {t("BUY_VOLUME")}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: COLOR_VOLUME_SELL }}
        />
        {t("SELL_VOLUME")}
      </span>
    </div>
  );

  // Volume zero-fills empty days, so "no data" means no trades in the window.
  const activeLoading = view === "VALUE" ? isLoading : volumeLoading;
  const activeEmpty = view === "VALUE" ? series.length === 0 : !hasVolume;
  const emptyLabel = view === "VALUE" ? t("EMPTY") : t("EMPTY_VOLUME");

  const chart = (
    <div
      className={cn(
        "relative w-full [&_.recharts-surface]:outline-none",
        chartHeightClassName,
      )}
    >
      {activeLoading ? (
        <ChartSkeleton />
      ) : activeEmpty ? (
        <div className="flex h-full items-center justify-center text-xs text-muted">
          {emptyLabel}
        </div>
      ) : (
        <ResponsiveContainer
          width="100%"
          height="100%"
          minHeight={150}
          initialDimension={{ width: 320, height: 208 }}
        >
          {view === "VALUE" ? (
            <ComposedChart
              data={series}
              margin={{ top: 10, right: 8, bottom: 20, left: -8 }}
            >
              <defs>
                <linearGradient id="marketFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={lineColor} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke={COLOR_GRID}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="ts"
                tickFormatter={formatTick}
                tick={{ fill: COLOR_AXIS_TICK, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={40}
                padding={{ left: 6, right: 6 }}
              />
              <YAxis
                yAxisId="market"
                tickFormatter={formatAxisValue}
                tick={{ fill: COLOR_AXIS_TICK, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
                orientation="right"
                domain={["auto", "auto"]}
              />
              <Tooltip
                cursor={<CrosshairCursor />}
                content={
                  <ChartTooltip
                    view={view}
                    showDemand={showDemand}
                    demandLabel={t("DEMAND")}
                    buyLabel={t("BUY_VOLUME")}
                    sellLabel={t("SELL_VOLUME")}
                    volumeGranularity={volumeGranularity}
                  />
                }
                isAnimationActive={false}
              />
              <Area
                yAxisId="market"
                type="monotone"
                dataKey="market"
                stroke={lineColor}
                strokeWidth={2}
                fill="url(#marketFill)"
                isAnimationActive={false}
                activeDot={<ActiveDotWithGuide color={lineColor} />}
              />
              {showDemand && hasDemand && (
                <Line
                  yAxisId="market"
                  type="stepAfter"
                  dataKey="demandScaled"
                  stroke={COLOR_WARNING}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          ) : (
            <BarChart
              data={volumeSeries}
              margin={{ top: 10, right: 8, bottom: 20, left: -8 }}
              barCategoryGap="20%"
            >
              <CartesianGrid
                stroke={COLOR_GRID}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="ts"
                tickFormatter={(ts) => formatVolumeTick(ts, volumeGranularity)}
                tick={{ fill: COLOR_AXIS_TICK, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={40}
                padding={{ left: 6, right: 6 }}
              />
              <YAxis
                tickFormatter={formatAxisValue}
                tick={{ fill: COLOR_AXIS_TICK, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={56}
                orientation="right"
                domain={[0, "auto"]}
              />
              <Tooltip
                cursor={{
                  fill: "color-mix(in oklab, var(--foreground) 4%, transparent)",
                }}
                content={
                  <ChartTooltip
                    view={view}
                    showDemand={showDemand}
                    demandLabel={t("DEMAND")}
                    buyLabel={t("BUY_VOLUME")}
                    sellLabel={t("SELL_VOLUME")}
                    volumeGranularity={volumeGranularity}
                  />
                }
                isAnimationActive={false}
              />
              <Bar
                dataKey="buys"
                fill={COLOR_VOLUME_BUY}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="sells"
                fill={COLOR_VOLUME_SELL}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      )}
    </div>
  );

  const stats3 = hideStats ? null : (
    <StatsRow
      lowLabel={t("LOWEST_VALUE")}
      highLabel={t("HIGHEST_VALUE")}
      nowLabel={t("CURRENT_VALUE")}
      low={stats.low ? stats.low.toLocaleString() : "-"}
      high={stats.high ? stats.high.toLocaleString() : "-"}
      now={
        displayPrice > 0 && Number.isFinite(displayPrice)
          ? displayPrice.toLocaleString()
          : "-"
      }
    />
  );

  if (flush) {
    return (
      <div className={cn("flex flex-col gap-5", className)}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          {rangeControl}
          <div className="flex items-center gap-3">
            {viewControl}
            {view === "VALUE" ? (
              <>
                <span aria-hidden="true" className="h-3 w-px bg-separator" />
                {demandControl}
              </>
            ) : (
              volumeLegend
            )}
          </div>
        </div>

        {chart}

        {stats3}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="rounded-xl border border-white/8 bg-overlay p-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {title && (
            <span className="text-xs font-semibold uppercase tracking-wider text-muted me-auto">
              {title}
            </span>
          )}
          {rangeControl}
          {view === "VALUE" && demandControl}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
          {viewControl}
          {view === "VOLUME" && volumeLegend}
        </div>

        <div className="mt-3">{chart}</div>
      </div>

      {stats3}
    </div>
  );
}
