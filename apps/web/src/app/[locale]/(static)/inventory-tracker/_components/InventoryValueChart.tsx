"use client";

import type { UserProfileResponseDto } from "@bloxswaps/dto";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  buildInventoryHistory,
  type InventoryValuePoint,
} from "../_data/inventoryHistory";
import SegmentedControl from "./SegmentedControl";

const RANGE_DAYS = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "1y": 365,
  all: 730,
} as const;

type Range = keyof typeof RANGE_DAYS;

const RANGES = [
  { id: "7d", labelKey: "RANGE_7D" },
  { id: "30d", labelKey: "RANGE_30D" },
  { id: "90d", labelKey: "RANGE_90D" },
  { id: "1y", labelKey: "RANGE_1Y" },
  { id: "all", labelKey: "RANGE_ALL" },
] as const satisfies readonly { id: Range; labelKey: string }[];

const formatTick = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

const formatAxisValue = (value: number) =>
  value >= 1000 ? `${Math.round(value / 1000)}K` : `${value}`;

export default function InventoryValueChart({
  itemCount,
  totalValue,
}: {
  itemCount: number;
  totalValue: UserProfileResponseDto["totalInventoryValue"];
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.CHART");
  const [range, setRange] = useState<Range>("30d");
  // Pinned at mount so the series does not shift under the user as time passes
  const [now] = useState(Date.now);

  const days = RANGE_DAYS[range];

  const points = useMemo(
    () => buildInventoryHistory(totalValue, itemCount, days, now),
    [days, itemCount, now, totalValue],
  );

  const first = points[0];
  const last = points[points.length - 1];
  const delta = first && last ? last.value - first.value : 0;

  return (
    <section className="rounded-2xl border border-border bg-overlay p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-white/60">
            {t("TITLE")}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-2xl font-bold tabular-nums text-white">
              <CoinIcon className="h-5 w-5" />
              {abbreviatePrice(totalValue.toString())}
            </span>
            {delta !== 0 ? (
              <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-success">
                {t("DELTA", {
                  amount: `+${abbreviatePrice(String(delta))}`,
                  days: String(days),
                })}
              </span>
            ) : null}
          </div>
        </div>

        <SegmentedControl
          ariaLabel={t("RANGE_ARIA")}
          options={RANGES.map((option) => ({
            id: option.id,
            label: t(option.labelKey),
          }))}
          size="sm"
          value={range}
          onChange={setRange}
        />
      </div>

      <p className="mt-3 text-[11px] text-white/30">
        {t("PLACEHOLDER_NOTICE")}
      </p>

      <div className="mt-4 h-56 sm:h-64">
        {points.length > 0 ? (
          <ResponsiveContainer height="100%" width="100%">
            <AreaChart data={points} margin={{ left: 4, right: 8, top: 8 }}>
              <defs>
                <linearGradient
                  id="inventoryValueFill"
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--accent)"
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--accent)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis
                axisLine={false}
                dataKey="timestamp"
                minTickGap={40}
                tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 11 }}
                tickFormatter={formatTick}
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                domain={["dataMin", "dataMax"]}
                tick={{ fill: "rgba(255,255,255,0.35)", fontSize: 11 }}
                tickFormatter={formatAxisValue}
                tickLine={false}
                width={44}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: "rgba(255,255,255,0.25)" }}
              />
              <Area
                dataKey="value"
                fill="url(#inventoryValueFill)"
                stroke="var(--accent)"
                strokeWidth={2}
                type="monotone"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : null}
      </div>
    </section>
  );
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: InventoryValuePoint }[];
}) {
  const t = useTranslations("PAGES.INVENTORY_TRACKER.CHART");
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-border bg-overlay px-3 py-2 shadow-xl">
      <p className="text-xs font-semibold text-white">
        {new Date(point.timestamp).toLocaleDateString(undefined, {
          month: "long",
          day: "numeric",
        })}
      </p>
      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/60">
        <CoinIcon className="h-3 w-3" />
        {t("TOOLTIP_VALUE")}
        <span className="font-semibold text-white">
          {abbreviatePrice(String(point.value))}
        </span>
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/60">
        <span className="h-2 w-2 rounded-full bg-accent" />
        {t("TOOLTIP_ITEMS")}
        <span className="font-semibold text-white">{point.items}</span>
      </p>
    </div>
  );
}
