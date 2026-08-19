"use client";

import { CHROMA_BORDER, rarityColor, rarityGradient } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";
import { EmptyState } from "@botops/src/components/ui/empty-state";
import { FilterChip } from "@botops/src/components/ui/filter-chip";
import { Panel } from "@botops/src/components/ui/panel";
import { useBotInventory } from "@botops/src/hooks/inventory/useBotInventory";
import { ApiError } from "@botops/src/lib/api/instance";
import { pluralize } from "@botops/src/lib/format";
import type { BotInventoryItem } from "@botops/src/types/bot-inventory";
import { cn, Input, TextField } from "@heroui/react";
import { useMemo, useState } from "react";

const readFailure = (error: Error) =>
  error instanceof ApiError && error.detail ? error.detail : error.message;

// Whole coins: bot stock is counted in items, and the decimals only add noise at this size
const coins = (value: number) => Math.round(value).toLocaleString("en-US");

// What an operator actually scans for: the biggest holdings, the most valuable, or a named item
const SORTS = [
  { key: "quantity", label: "Quantity" },
  { key: "value", label: "Value" },
  { key: "name", label: "Name" },
] as const;

type SortKey = (typeof SORTS)[number]["key"];

const lineValue = (item: BotInventoryItem) =>
  (item.marketPrice ?? 0) * item.quantity;

function InventoryCard({ item }: { item: BotInventoryItem }) {
  const color = rarityColor(item.rarity, item.chroma);
  const value =
    item.marketPrice === null ? null : item.marketPrice * item.quantity;

  return (
    <div
      className="relative flex h-[120px] flex-col overflow-hidden rounded-md border border-border"
      style={{ background: rarityGradient(item.rarity) }}
      title={`${item.displayName} · ${item.type} · ${item.rarity.toLowerCase()}${item.chroma ? " · chroma" : ""}`}
    >
      <span className="absolute top-1 right-1 z-10 rounded bg-black/55 px-1 font-semibold text-[10px] text-white/90 tabular-nums">
        ×{item.quantity}
      </span>

      {/* min-h-0 so the image gives way to the footer instead of pushing it past the card */}
      <div className="flex min-h-0 flex-1 items-center justify-center p-1.5">
        {item.image ? (
          // biome-ignore lint/performance/noImgElement: internal console, remote item urls
          <img
            alt=""
            className="max-h-full max-w-full object-contain"
            loading="lazy"
            src={item.image}
          />
        ) : (
          // Worth seeing rather than hiding: an item with no image is a catalogue gap
          <span className="text-[9px] text-muted uppercase tracking-[0.06em]">
            no image
          </span>
        )}
      </div>

      <div className="shrink-0 bg-black/45 px-1.5 py-1">
        <p
          className="truncate font-semibold text-[9px] uppercase tracking-[0.06em]"
          style={{ color }}
        >
          {item.type}
        </p>
        <p className="truncate font-semibold text-[11px] text-white/90 leading-tight">
          {item.displayName}
        </p>
        <p
          className={cn(
            "text-[10px] tabular-nums leading-tight",
            value ? "text-white/70" : "text-muted",
          )}
          title={
            item.marketPrice === null
              ? "No price row on file for this item"
              : `${coins(item.marketPrice)} each`
          }
        >
          {value ? coins(value) : "—"}
        </p>
      </div>

      <div
        className="h-0.5 shrink-0"
        style={{ background: item.chroma ? CHROMA_BORDER : color }}
      />
    </div>
  );
}

export function InventoryPanel({ botId }: { botId: Bot["id"] }) {
  const { data, error } = useBotInventory(botId);
  const [query, setQuery] = useState("");
  const [type, setType] = useState<BotInventoryItem["type"] | null>(null);
  const [sort, setSort] = useState<SortKey>("quantity");

  const items = data?.items;
  const shown = useMemo(() => {
    if (!items) return [];
    const needle = query.trim().toLowerCase();

    const filtered = items.filter(
      (item) =>
        (type === null || item.type === type) &&
        (needle === "" ||
          item.displayName.toLowerCase().includes(needle) ||
          item.type.toLowerCase().includes(needle) ||
          item.rarity.toLowerCase().includes(needle)),
    );

    return [...filtered].sort((left, right) => {
      if (sort === "name")
        return left.displayName.localeCompare(right.displayName);
      if (sort === "value") return lineValue(right) - lineValue(left);
      return right.quantity - left.quantity;
    });
  }, [items, query, type, sort]);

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

  const types = [...new Set(data.items.map((item) => item.type))].sort();
  // The totals follow what is on screen, so a filtered view never reads as the whole holding
  const shownQuantity = shown.reduce((sum, item) => sum + item.quantity, 0);
  const shownValue = shown.reduce((sum, item) => sum + lineValue(item), 0);
  const filtering = query.trim() !== "" || type !== null;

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

        <div className="flex flex-wrap items-center gap-1.5">
          <TextField
            aria-label="Filter items"
            className="min-w-[200px] flex-1"
            onChange={setQuery}
            value={query}
          >
            <Input
              className="h-[30px] text-[11.5px]"
              placeholder="Filter by name, type or rarity"
            />
          </TextField>

          {SORTS.map((option) => (
            <FilterChip
              active={sort === option.key}
              key={option.key}
              label={option.label}
              onSelect={() => setSort(option.key)}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip
            active={type === null}
            count={data.items.length}
            label="All"
            onSelect={() => setType(null)}
          />
          {types.map((name) => (
            <FilterChip
              active={type === name}
              count={data.items.filter((item) => item.type === name).length}
              key={name}
              label={name}
              onSelect={() => setType(type === name ? null : name)}
            />
          ))}

          {filtering && (
            <span className="ms-auto text-[11px] text-muted">
              {pluralize(shownQuantity, "item")} shown · {coins(shownValue)}{" "}
              coins
            </span>
          )}
        </div>

        {shown.length === 0 ? (
          <EmptyState message="Nothing in this bot's inventory matches that filter." />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-1.5">
            {shown.map((item) => (
              <InventoryCard item={item} key={item.itemDetailsId} />
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
