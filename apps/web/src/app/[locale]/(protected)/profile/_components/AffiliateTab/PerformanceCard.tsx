import { cn } from "@heroui/react";
import ExchangeIcon from "@web/public/images/affiliate/icon-exchange.svg";
import UsersIcon from "@web/public/images/affiliate/icon-users.svg";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviateCount } from "@web/src/lib/utils";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PANEL, PANEL_HEADING, TILE_ICON } from "./constants";
import {
  buildPerformanceSeries,
  PERFORMANCE_RANGES,
  type PerformancePoint,
  type PerformanceRange,
} from "./performance.placeholder";
import StatTile from "./StatTile";

const COLOR_GRID = "color-mix(in oklab, var(--separator) 70%, transparent)";
const COLOR_AXIS_TICK = "color-mix(in oklab, var(--muted) 90%, transparent)";

function ChartTooltip({
  active,
  incomeLabel,
  payload,
  registrationsLabel,
}: {
  active?: boolean;
  incomeLabel: string;
  payload?: Array<{ payload: PerformancePoint }>;
  registrationsLabel: string;
}) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;

  return (
    <div className="flex flex-col gap-2.5 rounded-[20px] border border-white/10 bg-black/90 p-4 backdrop-blur-[5px]">
      <p className="font-medium text-foreground text-sm">{point.label}</p>
      <p className="flex items-center gap-1.5 text-sm">
        <span className="size-2.5 rounded-full bg-accent" />
        <span className="text-muted">{abbreviateCount(point.income)}</span>
        <span className="text-muted/70">{incomeLabel}</span>
      </p>
      <p className="flex items-center gap-1.5 text-sm">
        <span className="size-2.5 rounded-full bg-white/70" />
        <span className="text-muted">+{point.registrations}</span>
        <span className="text-muted/70">{registrationsLabel}</span>
      </p>
    </div>
  );
}

function RangeTabs({
  onChange,
  value,
}: {
  onChange: (range: PerformanceRange) => void;
  value: PerformanceRange;
}) {
  const t = useTranslations("AFFILIATE.PERFORMANCE.RANGE");

  return (
    <div
      className="flex w-full items-center gap-0.5 rounded-[10px] bg-muted/5 p-0.5 backdrop-blur-[5px] sm:w-fit"
      role="tablist"
    >
      {PERFORMANCE_RANGES.map((range) => (
        <button
          key={range}
          aria-selected={range === value}
          className={cn(
            "flex-1 rounded-lg px-2.5 py-1.5 font-medium text-muted/70 text-xs transition-colors hover:text-foreground sm:flex-none",
            range === value && "bg-surface-tertiary text-foreground",
          )}
          role="tab"
          type="button"
          onClick={() => onChange(range)}
        >
          {t(range)}
        </button>
      ))}
    </div>
  );
}

export default function PerformanceCard() {
  const t = useTranslations("AFFILIATE.PERFORMANCE");
  const tA11y = useTranslations("AFFILIATE.A11Y");
  const locale = useLocale();
  const [range, setRange] = useState<PerformanceRange>("3M");

  const series = buildPerformanceSeries(range, locale);

  return (
    <div className={cn(PANEL, "flex flex-col gap-8")}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <h3 className={PANEL_HEADING}>{t("TITLE")}</h3>
          <p className="text-muted/70 text-sm">{t("SUBTITLE")}</p>
        </div>

        <div className="grid gap-4 @lg:grid-cols-2 @lg:gap-5 @5xl:grid-cols-3">
          <StatTile
            className="rounded-2xl @xs:rounded-[20px]"
            decimals={2}
            icon={
              <CoinIcon
                alt={tA11y("COIN_ICON")}
                className={TILE_ICON}
                sizes="52px"
              />
            }
            label={t("INCOME_FOR_PERIOD")}
            value={series.income}
          />
          <StatTile
            className="rounded-2xl @xs:rounded-[20px]"
            icon={
              <Image
                alt={tA11y("EXCHANGE_ICON")}
                className={TILE_ICON}
                src={ExchangeIcon}
              />
            }
            label={t("TRADES_A_DAY")}
            value={series.tradesPerDay}
          />
          {/* Spans the row rather than leaving an orphan gap at two columns. */}
          <div className="@lg:col-span-2 @5xl:col-span-1">
            <StatTile
              className="rounded-2xl @xs:rounded-[20px]"
              icon={
                <Image
                  alt={tA11y("USERS_ICON")}
                  className={TILE_ICON}
                  src={UsersIcon}
                />
              }
              label={t("TOTAL_USERS")}
              value={series.users}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <RangeTabs onChange={setRange} value={range} />

        <div className="h-[300px] w-full">
          <ResponsiveContainer height="100%" width="100%">
            <AreaChart
              data={series.points}
              margin={{ bottom: 0, left: 0, right: 8, top: 8 }}
            >
              <defs>
                <linearGradient
                  id="affiliateIncome"
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--accent)"
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--accent)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={COLOR_GRID} />
              <XAxis
                axisLine={false}
                dataKey="label"
                tick={{ fill: COLOR_AXIS_TICK, fontSize: 12 }}
                tickLine={false}
                tickMargin={12}
              />
              <YAxis
                axisLine={false}
                tick={{ fill: COLOR_AXIS_TICK, fontSize: 12 }}
                tickFormatter={abbreviateCount}
                tickLine={false}
                width={44}
              />
              <Tooltip
                content={
                  <ChartTooltip
                    incomeLabel={t("INCOME")}
                    registrationsLabel={t("REGISTRATIONS")}
                  />
                }
                cursor={{ stroke: "var(--accent)", strokeWidth: 1 }}
              />
              <Area
                activeDot={{ fill: "var(--accent)", r: 5, strokeWidth: 0 }}
                dataKey="income"
                dot={{ fill: "var(--accent)", r: 4, strokeWidth: 0 }}
                fill="url(#affiliateIncome)"
                stroke="var(--accent)"
                strokeWidth={2}
                type="linear"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
