"use client";

import type {
  ItemDetailsQuantityResponseDto,
  StockHistorySummaryResponseDto,
} from "@bloxswaps/dto";
import { Card, cn, Spinner } from "@heroui/react";
import { useItemStockHistory } from "@web/src/hooks/admin/useItemStockHistory";
import { useItemTradeVolume } from "@web/src/hooks/inventory/useItemTradeVolume";
import dynamic from "next/dynamic";
import { useState } from "react";
import ItemStockPicker from "../_components/content/pricing/ItemStockPicker";

// Recharts is a heavy dependency and nothing renders until an item is picked, so keep it
// out of the admin bundle until then
const StockHistoryPanels = dynamic(
  () => import("../_components/content/pricing/StockHistoryPanels"),
  { ssr: false },
);

const WINDOW_OPTIONS = [7, 30] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

function StatTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  tone?: "danger" | "warning";
}) {
  return (
    <div className="rounded-md border border-border/40 bg-background px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-muted/90">
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-xl font-semibold leading-none",
          tone === "danger" && "text-danger",
          tone === "warning" && "text-warning",
          !tone && "text-white",
        )}
      >
        {value}
      </div>
      <div className="mt-1 text-[11px] text-gray-500">{hint}</div>
    </div>
  );
}

export default function PricingPage() {
  const [item, setItem] = useState<ItemDetailsQuantityResponseDto | null>(null);
  const [days, setDays] = useState<number>(7);

  const { data: history, isLoading } = useItemStockHistory(
    item?.id ?? null,
    days,
  );
  // Fetches the full daily series keyed by item, so switching windows never refetches
  const { data: volume } = useItemTradeVolume(item?.id ?? null);

  // Fixed to the requested window rather than the data's extent, so an item with no
  // recent rows still renders against the full timeline instead of collapsing to a point.
  const now = Date.now();
  const domain: [number, number] = [now - days * DAY_MS, now];

  const summary = history?.summary;
  // Newest bucket is the current state; absent means we have no snapshots at all,
  // which is not the same as holding zero
  const latest = history?.points.at(-1);
  const percent = (
    ratio: StockHistorySummaryResponseDto["stockedOutRatio"] | undefined,
  ) => (ratio === undefined ? "—" : `${(ratio * 100).toFixed(1)}%`);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      <Card className="border border-border/50 bg-overlay p-4">
        <h3 className="mb-3 text-sm font-semibold text-white">Items</h3>
        <ItemStockPicker selectedId={item?.id ?? null} onSelect={setItem} />
      </Card>

      <Card className="border border-border/50 bg-overlay p-4">
        {!item ? (
          <div className="flex h-96 flex-col items-center justify-center text-gray-500">
            <p className="text-sm">Select an item to see its stock history</p>
            <p className="mt-1 text-xs text-gray-600">
              Items with nothing sellable are listed first
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {item.displayName}
                </h3>
                <p className="text-xs text-gray-400">
                  {item.rarity} · {item.type}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Time window"
                className="inline-flex items-center gap-0.5 rounded-lg bg-surface/60 p-1 ring-1 ring-inset ring-border/80"
              >
                {WINDOW_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={days === option}
                    onClick={() => setDays(option)}
                    className={cn(
                      "cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                      days === option
                        ? "bg-surface-tertiary text-foreground"
                        : "text-muted hover:text-foreground",
                    )}
                  >
                    {option}D
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <StatTile
                label="Stocked out"
                value={percent(summary?.stockedOutRatio)}
                hint="of window, users can't buy"
                tone={
                  summary && summary.stockedOutRatio > 0 ? "danger" : undefined
                }
              />
              <StatTile
                label="Saturated"
                value={percent(summary?.saturatedRatio)}
                hint="of window, we can't buy"
                tone={
                  summary && summary.saturatedRatio > 0 ? "warning" : undefined
                }
              />
              <StatTile
                label="Avg fill"
                value={summary ? summary.avgFillRatio.toFixed(2) : "—"}
                hint="time-weighted, of limit"
              />
              <StatTile
                label="Now"
                value={
                  latest
                    ? `${latest.inventoryQuantity} / ${latest.stockLimit}`
                    : "—"
                }
                hint="held / stock limit"
              />
            </div>

            {isLoading ? (
              <div className="flex h-96 items-center justify-center">
                <Spinner color="current" size="sm" />
              </div>
            ) : !history?.points.length ? (
              <div className="flex h-96 items-center justify-center text-sm text-gray-500">
                No stock snapshots recorded for this item yet
              </div>
            ) : (
              <StockHistoryPanels
                points={history.points}
                volume={volume ?? []}
                domain={domain}
              />
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
