"use client";

import { CHROMA_BORDER, rarityColor, rarityGradient } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { Panel } from "@botops/src/components/ui/panel";
import { useBotInventory } from "@botops/src/hooks/inventory/useBotInventory";
import { ApiError } from "@botops/src/lib/api/instance";
import { pluralize } from "@botops/src/lib/format";
import type { BotInventoryItem } from "@botops/src/types/bot-inventory";
import { cn } from "@heroui/react";

const readFailure = (error: Error) =>
  error instanceof ApiError && error.detail ? error.detail : error.message;

// Whole coins: bot stock is counted in items, and the decimals only add noise at this size
const coins = (value: number) => Math.round(value).toLocaleString("en-US");

function InventoryCard({ item }: { item: BotInventoryItem }) {
  const color = rarityColor(item.rarity, item.chroma);

  return (
    <div
      className="relative flex h-[132px] flex-col overflow-hidden rounded-md border border-border"
      style={{
        background: rarityGradient(item.rarity),
        borderBottom: item.chroma ? "none" : `2px solid ${color}`,
      }}
      title={`${item.displayName} · ${item.type} · ${item.rarity.toLowerCase()}`}
    >
      {item.chroma && (
        <div
          className="absolute right-0 bottom-0 left-0 z-10 h-0.5"
          style={{ background: CHROMA_BORDER }}
        />
      )}

      <span className="absolute top-1 right-1 z-10 rounded bg-black/45 px-1 font-semibold text-[10px] text-white/85 tabular-nums">
        x{item.quantity}
      </span>

      {/* biome-ignore lint/performance/noImgElement: the console is internal and these are remote item urls */}
      <img
        alt=""
        className="mx-auto mt-4 h-[60px] w-[60px] object-contain"
        loading="lazy"
        src={item.image}
      />

      <div className="mt-auto bg-linear-to-t from-black/75 to-transparent px-1.5 pt-3 pb-1">
        <p
          className="truncate font-semibold text-[10px] uppercase tracking-wide"
          style={{ color }}
        >
          {item.type}
        </p>
        <p className="truncate font-semibold text-[11px] text-white/90">
          {item.displayName}
        </p>
        <p
          className={cn(
            "text-[11px] tabular-nums",
            item.marketPrice === null ? "text-muted" : "text-white/70",
          )}
        >
          {item.marketPrice === null
            ? "no price on file"
            : coins(item.marketPrice * item.quantity)}
        </p>
      </div>
    </div>
  );
}

export function InventoryPanel({ botId }: { botId: Bot["id"] }) {
  const { data, error } = useBotInventory(botId);

  if (error && !data) {
    return (
      <EmptyState
        message={`We could not read this bot's inventory. ${readFailure(error)}`}
      />
    );
  }
  if (!data) return <EmptyState message="Reading the inventory snapshot…" />;

  // Only when redis held nothing at all - an unknown-only snapshot still has something to report
  if (data.items.length === 0 && data.unknownItemIds.length === 0) {
    return (
      <EmptyState message="This bot holds nothing. The snapshot in redis is empty, which is also what a cleared inventory looks like." />
    );
  }

  return (
    <Panel
      meta={`${pluralize(data.totalQuantity, "item")} · ${coins(data.totalValue)} coins`}
      title="Inventory"
    >
      <div className="flex flex-col gap-2 p-pane">
        {data.unknownItemIds.length > 0 && (
          <p className="text-[11px] text-warning leading-[1.45]">
            {pluralize(data.unknownItemIds.length, "item")} in redis{" "}
            {data.unknownItemIds.length === 1 ? "has" : "have"} no row in
            item_details, so{" "}
            {data.unknownItemIds.length === 1 ? "it is" : "they are"} not shown
            or counted.
          </p>
        )}

        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
          {data.items.map((item) => (
            <InventoryCard item={item} key={item.itemDetailsId} />
          ))}
        </div>
      </div>
    </Panel>
  );
}
