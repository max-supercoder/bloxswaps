"use client";

import type { ItemStockSnapshot } from "@bloxswaps/database";
import type {
  StockHistoryPointResponseDto,
  TradeVolumePointResponseDto,
} from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Recharts forwards these as SVG attrs; browsers resolve var() at paint.
// Stock is the subject rather than a state, so it stays neutral ink and leaves the
// status hues free to mean only "stocked out" / "saturated".
const COLOR_STOCK = "var(--foreground)";
const COLOR_LIMIT = "color-mix(in oklab, var(--muted) 85%, transparent)";
const COLOR_PRICE = "var(--accent)";
const COLOR_STOCKOUT = "var(--danger)";
const COLOR_SATURATED = "var(--warning)";
// Gross flow keeps the value sheet's colours: green for what we bought, red for what we sold.
// Net takes the same neutral ink as the stock area, because it is that same quantity seen as
// a rate rather than a level — the day's net flow *is* the day's change in stock. Reusing
// green or red for it would read as a third kind of trade.
const COLOR_FLOW_IN = "var(--success)";
const COLOR_FLOW_OUT = "var(--danger)";
const COLOR_FLOW_NET =
  "color-mix(in oklab, var(--foreground) 55%, transparent)";
const COLOR_GRID = "color-mix(in oklab, var(--separator) 70%, transparent)";
const COLOR_AXIS_TICK = "color-mix(in oklab, var(--muted) 90%, transparent)";
const COLOR_CROSSHAIR = "color-mix(in oklab, var(--muted) 60%, transparent)";

// Every panel shares this so one hover crosshairs all three. Syncing by value, not by
// index — the stock series has hundreds of buckets while flow has one bar per day, so
// index syncing would pair unrelated points.
const SYNC_ID = "item-stock-history";

// Ribbons sit in the outer 5% of the stock plot: stockout hugs the floor, saturation the
// ceiling, so each sits where the area itself lands in that state.
const RIBBON_FRACTION = 0.05;

// `ts` and the prices stay bare: recharts plots epoch milliseconds, not the Date the
// model carries, and the Decimal price columns arrive as strings that have to be
// coerced before they can be plotted.
type StockDatum = {
  ts: number;
  inventory: ItemStockSnapshot["inventoryQuantity"];
  inventoryOnline: ItemStockSnapshot["inventoryQuantityOnline"];
  limit: ItemStockSnapshot["stockLimit"];
  appAvailable: ItemStockSnapshot["appAvailableQuantity"];
  userAvailable: ItemStockSnapshot["userAvailableQuantity"];
  reservedOut: ItemStockSnapshot["inProgressAppQuantity"];
  inbound: ItemStockSnapshot["inProgressUserQuantity"];
  market: number;
  band: [number, number];
};

// Net is a signed difference rather than a counted quantity, hence the bare number
type FlowDatum = {
  ts: number;
  inflow: TradeVolumePointResponseDto["sells"];
  outflow: TradeVolumePointResponseDto["buys"];
  net: number;
};

type Run = { from: number; to: number };

function formatTick(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatHoverDate(ts: number) {
  const d = new Date(ts);
  return `${d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  })} ${d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })}`;
}

/**
 * Contiguous stretches where `key` sat at zero, as x-domain ranges.
 *
 * Each point holds until the next one, so a run ends at the *following* point's timestamp
 * rather than its own — a run that reaches the end of the data extends to the window edge.
 */
function zeroRuns(
  points: StockDatum[],
  key: "appAvailable" | "userAvailable",
  domainEnd: number,
): Run[] {
  const runs: Run[] = [];
  let from: number | null = null;

  for (const point of points) {
    if (point[key] === 0) {
      if (from === null) from = point.ts;
      continue;
    }
    if (from !== null) {
      runs.push({ from, to: point.ts });
      from = null;
    }
  }
  if (from !== null) runs.push({ from, to: domainEnd });

  return runs;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: StockDatum & Partial<FlowDatum> }>;
}) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;

  const fill = point.limit
    ? (point.limit - point.userAvailable) / point.limit
    : 0;

  return (
    <div className="rounded-md border border-border bg-surface-tertiary px-2.5 py-1.5 text-[11px] tabular-nums text-foreground">
      <div className="text-muted">{formatHoverDate(point.ts)}</div>
      {point.limit != null && (
        <>
          <div className="mt-0.5 font-semibold">
            {point.inventory} / {point.limit} held · {Math.round(fill * 100)}%
            full
          </div>
          <div className="text-muted">
            {point.appAvailable} sellable · {point.userAvailable} buyable
          </div>
          {/* Only shown when non-zero: this is what accounts for held exceeding sellable */}
          {(point.reservedOut > 0 || point.inbound > 0) && (
            <div className="text-muted">
              {point.reservedOut} reserved out · {point.inbound} inbound
            </div>
          )}
          {point.inventory > point.inventoryOnline && (
            <div className="text-muted">
              {point.inventory - point.inventoryOnline} stranded on offline bots
            </div>
          )}
          {point.appAvailable === 0 && (
            <div style={{ color: COLOR_STOCKOUT }}>
              {point.inventoryOnline === 0 && point.inventory > 0
                ? "Stocked out — every holding bot is offline"
                : "Stocked out"}
            </div>
          )}
          {point.userAvailable === 0 && (
            <div style={{ color: COLOR_SATURATED }}>Saturated</div>
          )}
        </>
      )}
      {point.market != null && (
        <div className="mt-0.5" style={{ color: COLOR_PRICE }}>
          {point.market.toLocaleString()} market
        </div>
      )}
      {point.net != null && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          <div style={{ color: COLOR_FLOW_IN }}>+{point.inflow} bought</div>
          <div style={{ color: COLOR_FLOW_OUT }}>−{point.outflow} sold</div>
          <div className="font-semibold">
            {point.net > 0 ? "+" : ""}
            {point.net} net
          </div>
        </div>
      )}
    </div>
  );
}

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

function PanelHeading({
  title,
  legend,
}: {
  title: string;
  legend: React.ReactNode;
}) {
  return (
    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-muted/90">
        {title}
      </span>
      <div className="flex items-center gap-3 text-[11px] text-muted">
        {legend}
      </div>
    </div>
  );
}

function LegendSwatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full"
        style={{ background: color }}
      />
      {label}
    </span>
  );
}

/** Shared axis config — every panel plots the same real timeline. */
function timeAxis(domain: [number, number], showTicks: boolean) {
  return {
    dataKey: "ts" as const,
    // Without an explicit numeric time scale recharts spaces points evenly and ignores
    // their timestamps, which would draw an 8-hour gap as wide as a 5-minute one.
    type: "number" as const,
    scale: "time" as const,
    domain,
    tickFormatter: formatTick,
    tick: showTicks ? { fill: COLOR_AXIS_TICK, fontSize: 11 } : false,
    height: showTicks ? 24 : 0,
    axisLine: false,
    tickLine: false,
    minTickGap: 40,
  };
}

const Y_AXIS_PROPS = {
  tick: { fill: COLOR_AXIS_TICK, fontSize: 11 },
  axisLine: false,
  tickLine: false,
  width: 44,
  orientation: "right" as const,
};

export default function StockHistoryPanels({
  points,
  volume,
  domain,
  className,
}: {
  points: StockHistoryPointResponseDto[];
  volume: TradeVolumePointResponseDto[];
  domain: [number, number];
  className?: string;
}) {
  const stock: StockDatum[] = points.map((point) => ({
    ts: new Date(point.capturedAt).getTime(),
    inventory: point.inventoryQuantity,
    inventoryOnline: point.inventoryQuantityOnline,
    limit: point.stockLimit,
    appAvailable: point.appAvailableQuantity,
    userAvailable: point.userAvailableQuantity,
    reservedOut: point.inProgressAppQuantity,
    inbound: point.inProgressUserQuantity,
    // Decimal columns arrive as strings; recharts plots plain numbers
    market: Number(point.marketPrice),
    band: [Number(point.buyPrice), Number(point.sellPrice)],
  }));

  // The volume DTO names its fields from the *user's* side — `buys` counts APP-role items
  // (what users bought, so stock leaving us) and `sells` counts USER-role items (what users
  // sold us, so stock arriving). This panel is the platform's view, so they swap.
  //
  // Both gross bars sit above the axis so their heights can be compared directly; mirroring
  // one below made the taller side ambiguous. Net is the only signed series, so a bar below
  // the line means exactly one thing: stock left that day.
  const flow: FlowDatum[] = volume
    .map((day) => ({
      ts: new Date(day.date).getTime(),
      inflow: day.sells,
      outflow: day.buys,
      net: day.sells - day.buys,
    }))
    .filter((day) => day.ts >= domain[0] && day.ts <= domain[1]);

  const maxLimit = Math.max(
    ...stock.map((d) => Math.max(d.limit, d.inventory)),
    1,
  );
  const ribbon = maxLimit * RIBBON_FRACTION;
  const stockouts = zeroRuns(stock, "appAvailable", domain[1]);
  const saturations = zeroRuns(stock, "userAvailable", domain[1]);

  // One bar per day; widen it on short windows so a 7-day view isn't three hairlines.
  const barSize = domain[1] - domain[0] <= 8 * 86_400_000 ? 16 : 6;

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <section>
        <PanelHeading
          title="Stock"
          legend={
            <>
              <LegendSwatch color={COLOR_STOCK} label="Held" />
              <LegendSwatch color={COLOR_LIMIT} label="Limit" />
              <LegendSwatch color={COLOR_STOCKOUT} label="Stocked out" />
              <LegendSwatch color={COLOR_SATURATED} label="Saturated" />
            </>
          }
        />
        <div className="h-56 w-full [&_.recharts-surface]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={stock}
              syncId={SYNC_ID}
              syncMethod="value"
              margin={{ top: 6, right: 4, bottom: 0, left: -8 }}
            >
              <defs>
                <linearGradient id="heldFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLOR_STOCK} stopOpacity={0.3} />
                  <stop
                    offset="100%"
                    stopColor={COLOR_STOCK}
                    stopOpacity={0.04}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={COLOR_GRID} vertical={false} />
              <XAxis {...timeAxis(domain, false)} />
              <YAxis {...Y_AXIS_PROPS} domain={[0, maxLimit]} />

              {stockouts.map((run) => (
                <ReferenceArea
                  key={`out-${run.from}`}
                  x1={run.from}
                  x2={run.to}
                  y1={0}
                  y2={ribbon}
                  fill={COLOR_STOCKOUT}
                  fillOpacity={0.55}
                  ifOverflow="hidden"
                />
              ))}
              {saturations.map((run) => (
                <ReferenceArea
                  key={`sat-${run.from}`}
                  x1={run.from}
                  x2={run.to}
                  y1={maxLimit - ribbon}
                  y2={maxLimit}
                  fill={COLOR_SATURATED}
                  fillOpacity={0.45}
                  ifOverflow="hidden"
                />
              ))}

              <Tooltip
                cursor={<CrosshairCursor />}
                content={<ChartTooltip />}
                isAnimationActive={false}
              />
              {/* stepAfter everywhere: a snapshot is the state until the next one, so
                  interpolating would invent stock levels that never existed. */}
              <Area
                type="stepAfter"
                dataKey="inventory"
                stroke={COLOR_STOCK}
                strokeWidth={1.5}
                fill="url(#heldFill)"
                isAnimationActive={false}
                activeDot={{ r: 3, fill: COLOR_STOCK, stroke: "none" }}
              />
              <Line
                type="stepAfter"
                dataKey="limit"
                stroke={COLOR_LIMIT}
                strokeWidth={1}
                dot={false}
                isAnimationActive={false}
                activeDot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <PanelHeading
          title="Price"
          legend={
            <>
              <LegendSwatch color={COLOR_PRICE} label="Market" />
              <span className="text-muted/70">shaded = buy–sell band</span>
            </>
          }
        />
        <div className="h-36 w-full [&_.recharts-surface]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={stock}
              syncId={SYNC_ID}
              syncMethod="value"
              margin={{ top: 6, right: 4, bottom: 0, left: -8 }}
            >
              <CartesianGrid stroke={COLOR_GRID} vertical={false} />
              <XAxis {...timeAxis(domain, false)} />
              <YAxis {...Y_AXIS_PROPS} domain={["auto", "auto"]} />
              <Tooltip
                cursor={<CrosshairCursor />}
                content={<ChartTooltip />}
                isAnimationActive={false}
              />
              <Area
                type="stepAfter"
                dataKey="band"
                stroke="none"
                fill={COLOR_PRICE}
                fillOpacity={0.16}
                isAnimationActive={false}
                activeDot={false}
              />
              <Line
                type="stepAfter"
                dataKey="market"
                stroke={COLOR_PRICE}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
                activeDot={{ r: 3, fill: COLOR_PRICE, stroke: "none" }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <PanelHeading
          title="Flow"
          legend={
            <>
              <LegendSwatch color={COLOR_FLOW_IN} label="Bought from users" />
              <LegendSwatch color={COLOR_FLOW_OUT} label="Sold to users" />
              <LegendSwatch color={COLOR_FLOW_NET} label="Net" />
            </>
          }
        />
        <div className="h-32 w-full [&_.recharts-surface]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={flow}
              syncId={SYNC_ID}
              syncMethod="value"
              margin={{ top: 6, right: 4, bottom: 0, left: -8 }}
            >
              <CartesianGrid stroke={COLOR_GRID} vertical={false} />
              <XAxis {...timeAxis(domain, true)} />
              <YAxis {...Y_AXIS_PROPS} domain={["auto", "auto"]} />
              <Tooltip
                cursor={{
                  fill: "color-mix(in oklab, var(--foreground) 4%, transparent)",
                }}
                content={<ChartTooltip />}
                isAnimationActive={false}
              />
              <ReferenceLine y={0} stroke={COLOR_AXIS_TICK} />
              <Bar
                dataKey="inflow"
                fill={COLOR_FLOW_IN}
                barSize={barSize}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="outflow"
                fill={COLOR_FLOW_OUT}
                barSize={barSize}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              {/* Narrower than the gross pair so it reads as derived from them rather
                  than as a third direction of trade */}
              <Bar
                dataKey="net"
                fill={COLOR_FLOW_NET}
                barSize={Math.max(3, Math.round(barSize * 0.55))}
                radius={2}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
