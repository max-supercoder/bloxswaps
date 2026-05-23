"use client";

import type {
  ItemDetailsQuantityResponseDto,
  PriceHistoryPointDto,
} from "@bloxswaps/dto";
import { cn, Modal, Spinner } from "@heroui/react";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  EqualsIcon,
  HashIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { useItemPriceHistory } from "@web/src/hooks/inventory/useItemPriceHistory";
import { Link } from "@web/src/i18n/navigation";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatValue, hexToRgba, itemSlug, rarityHex } from "./utils";

type RangeKey = "7D" | "30D" | "90D" | "1Y" | "ALL";

const RANGE_OPTIONS: { key: RangeKey; days: number | undefined }[] = [
  { key: "7D", days: 7 },
  { key: "30D", days: 30 },
  { key: "90D", days: 90 },
  { key: "1Y", days: 365 },
  { key: "ALL", days: undefined },
];

type Props = {
  item: ItemDetailsQuantityResponseDto | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

type ChartPoint = {
  ts: number;
  market: number;
  demand: number | null;
  demandScaled: number | null;
};

type Stats = { low: number; high: number; average: number; points: number };

type Derived = {
  series: ChartPoint[];
  stats: Stats;
  hasDemand: boolean;
};

const EMPTY_DERIVED: Derived = {
  series: [],
  stats: { low: 0, high: 0, average: 0, points: 0 },
  hasDemand: false,
};

function derive(points: PriceHistoryPointDto[]): Derived {
  if (points.length === 0) return EMPTY_DERIVED;

  const base: ChartPoint[] = [];
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  let sum = 0;
  let count = 0;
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
    sum += market;
    count += 1;

    base.push({ ts, market, demand, demandScaled: null });
  }

  if (count === 0) return EMPTY_DERIVED;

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

  // Extend the last known price as a flat line up to "now" so the chart
  // doesn't render as a single dot when no snapshots fall inside the window.
  // Appended after stats so it doesn't inflate `points` or skew the average.
  const last = base.at(-1);
  const now = Date.now();
  const series =
    last && last.ts < now - 60_000 ? [...base, { ...last, ts: now }] : base;

  return {
    series,
    stats: { low, high, average: Math.round(sum / count), points: count },
    hasDemand,
  };
}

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

const CROSSHAIR_STROKE = "rgba(180,200,230,0.35)";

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
      stroke={CROSSHAIR_STROKE}
      strokeWidth={1}
      strokeDasharray="3 3"
    />
  );
}

function ActiveDotWithGuide(props: { cx?: number; cy?: number }) {
  const { cx, cy } = props;
  if (cx == null || cy == null) return null;
  return (
    <g pointerEvents="none">
      <line
        x1={-9999}
        x2={9999}
        y1={cy}
        y2={cy}
        stroke={CROSSHAIR_STROKE}
        strokeWidth={1}
        strokeDasharray="3 3"
      />
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill="#facc15"
        stroke="rgba(0,0,0,0.85)"
        strokeWidth={2}
      />
    </g>
  );
}

function ChartTooltip({
  active,
  payload,
  showDemand,
  demandLabel,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
  showDemand: boolean;
  demandLabel: string;
}) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  return (
    <div className="rounded-md border border-white/10 bg-black/80 px-2.5 py-1.5 text-[11px] tabular-nums text-white shadow-lg backdrop-blur-sm">
      <div className="text-white/60">{formatHoverDate(point.ts)}</div>
      <div className="mt-0.5 font-semibold">
        {point.market.toLocaleString()}
      </div>
      {showDemand && point.demand !== null && (
        <div className="mt-0.5 text-green-400">
          {demandLabel} {point.demand}/10
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-white/8 bg-white/2 px-3 py-2.5">
      <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-white/50">
        {icon}
        {label}
      </div>
      <div className="text-sm font-semibold text-white tabular-nums">
        {value}
      </div>
    </div>
  );
}

export default function ItemDetailsModal({
  item,
  isOpen,
  onOpenChange,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAILS");
  const [range, setRange] = useState<RangeKey>("ALL");
  const [showDemand, setShowDemand] = useState(false);

  const days = RANGE_OPTIONS.find((r) => r.key === range)?.days;

  const { data: prices, isLoading } = useItemPriceHistory(
    item?.id ?? null,
    days,
    isOpen,
  );

  const { series, stats, hasDemand } = useMemo(
    () => (prices ? derive(prices) : EMPTY_DERIVED),
    [prices],
  );

  const rarityColor = item ? rarityHex(item.rarity, false) : "#A9A9A9";
  const nameColor = item?.chroma ? "#FE02D3" : rarityColor;

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={onOpenChange}
      >
        <Modal.Container size="md" placement="center">
          <Modal.Dialog className="w-full max-w-md border border-white/8 bg-overlay">
            <Modal.CloseTrigger />
            <Modal.Header className="px-5 pt-5 pb-2">
              <Modal.Heading className="text-xs font-semibold uppercase tracking-wider text-white/60">
                {t("TITLE")}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-3 px-5 pb-5">
              {item && (
                <>
                  <div className="relative overflow-hidden rounded-xl border border-white/8 bg-linear-to-br from-white/4 to-transparent px-4 py-4">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 opacity-30"
                      style={{
                        background: `radial-gradient(circle at 100% 0%, ${hexToRgba(
                          nameColor,
                          0.25,
                        )}, transparent 60%)`,
                      }}
                    />
                    <div className="relative flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-1 min-w-0">
                        <div
                          className="h-6 w-6 rounded-md shrink-0"
                          style={{
                            background: item.chroma
                              ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                              : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
                          }}
                        />
                        <div className="text-xs text-white/60 mt-1">
                          {item.type || "-"}
                        </div>
                        <div
                          className="text-base font-bold uppercase tracking-wide leading-tight truncate"
                          style={{ color: nameColor }}
                        >
                          {item.chroma
                            ? t("CHROMA_NAME", { name: item.displayName })
                            : item.displayName}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <TrendUpIcon
                            size={14}
                            className="text-yellow-400"
                            weight="fill"
                          />
                          <span className="text-base font-semibold text-white tabular-nums">
                            {formatValue(item.currentPrices.marketPrice)}
                          </span>
                        </div>
                      </div>
                      {item.image && (
                        <div className="relative h-20 w-20 shrink-0">
                          <Image
                            fill
                            unoptimized
                            alt={item.displayName}
                            className="object-contain"
                            sizes="80px"
                            src={item.image}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/8 bg-white/2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-8 items-center gap-0.5 rounded-lg bg-white/5 p-0.5">
                        {RANGE_OPTIONS.map(({ key }) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setRange(key)}
                            className={cn(
                              "rounded-md px-2.5 py-1 text-xs cursor-pointer transition-colors",
                              range === key
                                ? "bg-white/10 font-medium text-white"
                                : "text-white/60 hover:text-white/80",
                            )}
                          >
                            {key === "ALL" ? t("ALL") : key}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={!hasDemand}
                        onClick={() => setShowDemand((v) => !v)}
                        aria-pressed={showDemand && hasDemand}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors",
                          !hasDemand && "cursor-not-allowed opacity-40",
                          hasDemand && "cursor-pointer",
                          showDemand && hasDemand
                            ? "border-green-500/50 bg-green-500/10 text-white"
                            : "border-white/10 bg-white/5 text-white/60 hover:text-white/80",
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full transition-colors",
                            showDemand && hasDemand
                              ? "bg-green-500"
                              : "bg-white/30",
                          )}
                        />
                        {t("DEMAND")}
                      </button>
                    </div>

                    <div className="relative mt-3 h-52 w-full">
                      {isLoading ? (
                        <div className="flex h-full items-center justify-center">
                          <Spinner size="sm" />
                        </div>
                      ) : series.length === 0 ? (
                        <div className="flex h-full items-center justify-center text-xs text-white/50">
                          {t("EMPTY")}
                        </div>
                      ) : (
                        <ResponsiveContainer
                          width="100%"
                          height="100%"
                          minHeight={150}
                          initialDimension={{ width: 320, height: 208 }}
                        >
                          <ComposedChart
                            data={series}
                            margin={{
                              top: 10,
                              right: 8,
                              bottom: 20,
                              left: -8,
                            }}
                          >
                            <defs>
                              <linearGradient
                                id="marketFill"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="0%"
                                  stopColor="#facc15"
                                  stopOpacity={0.45}
                                />
                                <stop
                                  offset="100%"
                                  stopColor="#facc15"
                                  stopOpacity={0.02}
                                />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              stroke="rgba(255,255,255,0.05)"
                              strokeDasharray="3 3"
                              vertical={false}
                            />
                            <XAxis
                              dataKey="ts"
                              tickFormatter={formatTick}
                              tick={{
                                fill: "rgba(255,255,255,0.45)",
                                fontSize: 10,
                              }}
                              axisLine={false}
                              tickLine={false}
                              minTickGap={40}
                              padding={{ left: 6, right: 6 }}
                            />
                            <YAxis
                              yAxisId="market"
                              tickFormatter={formatAxisValue}
                              tick={{
                                fill: "rgba(255,255,255,0.45)",
                                fontSize: 10,
                              }}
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
                                  showDemand={showDemand}
                                  demandLabel={t("DEMAND")}
                                />
                              }
                              isAnimationActive={false}
                            />
                            <Area
                              yAxisId="market"
                              type="monotone"
                              dataKey="market"
                              stroke="#facc15"
                              strokeWidth={2}
                              fill="url(#marketFill)"
                              isAnimationActive={false}
                              activeDot={<ActiveDotWithGuide />}
                            />
                            {showDemand && hasDemand && (
                              <Line
                                yAxisId="market"
                                type="stepAfter"
                                dataKey="demandScaled"
                                stroke="#22c55e"
                                strokeWidth={1.75}
                                strokeDasharray="6 4"
                                dot={false}
                                connectNulls
                                isAnimationActive={false}
                              />
                            )}
                          </ComposedChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <StatCard
                      label={t("LOW")}
                      value={stats.low.toLocaleString()}
                      icon={
                        <ArrowDownIcon size={11} className="text-white/40" />
                      }
                    />
                    <StatCard
                      label={t("HIGH")}
                      value={stats.high.toLocaleString()}
                      icon={<ArrowUpIcon size={11} className="text-white/40" />}
                    />
                    <StatCard
                      label={t("AVERAGE")}
                      value={stats.average.toLocaleString()}
                      icon={<EqualsIcon size={11} className="text-white/40" />}
                    />
                    <StatCard
                      label={t("POINTS")}
                      value={stats.points.toLocaleString()}
                      icon={<HashIcon size={11} className="text-white/40" />}
                    />
                  </div>

                  <Link
                    href={{
                      pathname: "/mm2-values/[slug]",
                      params: { slug: itemSlug(item.displayName, item.chroma) },
                    }}
                    className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/8 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition-colors hover:border-white/15 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {t("VIEW_MORE")}
                    <ArrowRightIcon size={14} weight="bold" />
                  </Link>
                </>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
