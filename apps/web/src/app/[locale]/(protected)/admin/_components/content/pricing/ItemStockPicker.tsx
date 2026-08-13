"use client";

import type { ItemDetails } from "@bloxswaps/database";
import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { cn, SearchField, Spinner } from "@heroui/react";
import { useAdminItemsQuery } from "@web/src/hooks/admin/useAdminItemsQuery";
import Image from "next/image";
import { memo, useMemo, useState } from "react";

/**
 * Fill ratio from the live quantities the item list already carries: how much of the
 * stock limit we're currently holding. 0 means we hold nothing, 1 means we're at the cap.
 */
function fillRatio(item: ItemDetailsQuantityResponseDto) {
  if (!item.stockLimit) return 0;
  return (item.stockLimit - item.userAvailableQuantity) / item.stockLimit;
}

/**
 * Rank so the items worth looking at surface first: nothing sellable is the binding
 * constraint, no room to buy is second, then everything else by how far from mid-band it sits.
 */
function severity(item: ItemDetailsQuantityResponseDto) {
  if (item.appAvailableQuantity === 0) return 2;
  if (item.userAvailableQuantity === 0) return 1;
  return 0;
}

function StatusDot({ item }: { item: ItemDetailsQuantityResponseDto }) {
  const stockedOut = item.appAvailableQuantity === 0;
  const saturated = item.userAvailableQuantity === 0;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        stockedOut && "bg-danger",
        !stockedOut && saturated && "bg-warning",
        !stockedOut && !saturated && "bg-white/20",
      )}
    />
  );
}

// Memoised because the list runs to ~800 rows and re-renders on every keystroke in
// the search box. It takes `onSelect` and calls it with its own item, rather than a
// per-row arrow from the parent, which would be a new function each render and defeat this.
const ItemRow = memo(function ItemRow({
  item,
  isSelected,
  onSelect,
}: {
  item: ItemDetailsQuantityResponseDto;
  isSelected: boolean;
  onSelect: (item: ItemDetailsQuantityResponseDto) => void;
}) {
  return (
    <button
      className={cn(
        "flex w-full items-center gap-3 border-b border-border/20 px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-surface/30",
        isSelected && "border-l-2 border-l-accent bg-surface/40",
      )}
      type="button"
      onClick={() => onSelect(item)}
    >
      {item.image ? (
        <Image
          alt={item.displayName}
          className="rounded bg-overlay object-contain"
          height={28}
          src={item.image}
          width={28}
        />
      ) : null}

      <span className="min-w-0 flex-1 truncate text-sm text-white">
        {item.displayName}
      </span>

      <StatusDot item={item} />
      <span className="w-9 shrink-0 text-end text-[11px] tabular-nums text-gray-400">
        {Math.round(fillRatio(item) * 100)}%
      </span>
    </button>
  );
});

export default function ItemStockPicker({
  selectedId,
  onSelect,
}: {
  selectedId: ItemDetails["id"] | null;
  onSelect: (item: ItemDetailsQuantityResponseDto) => void;
}) {
  const { data: items, isLoading } = useAdminItemsQuery();
  const [search, setSearch] = useState("");

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (items ?? [])
      .filter((item) =>
        query ? item.displayName.toLowerCase().includes(query) : true,
      )
      .sort(
        (a, b) =>
          severity(b) - severity(a) ||
          Math.abs(fillRatio(b) - 0.5) - Math.abs(fillRatio(a) - 0.5),
      );
  }, [items, search]);

  return (
    <div className="space-y-3">
      <SearchField
        aria-label="Search items by name"
        className="w-full"
        fullWidth
        value={search}
        variant="secondary"
        onChange={setSearch}
      >
        <SearchField.Group className="flex h-11 items-center rounded-md border border-border/50 bg-background transition-colors focus-within:border-accent/70">
          <SearchField.SearchIcon className="ms-3 h-4 w-4 text-gray-500" />
          <SearchField.Input
            className="min-w-0 flex-1 bg-transparent px-3 text-xs text-white placeholder:text-gray-500/70 outline-none"
            placeholder="Search items..."
          />
          {search ? (
            <SearchField.ClearButton
              aria-label="Clear search"
              className="me-2 h-6 w-6 rounded text-gray-400 transition-colors hover:text-white"
              onPress={() => setSearch("")}
            />
          ) : null}
        </SearchField.Group>
      </SearchField>

      <div className="max-h-[560px] overflow-y-auto rounded-md border border-border/40 bg-background scrollbar-thin scrollbar-track-transparent scrollbar-thumb-[#1A1A1D]">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner color="current" size="sm" />
            <span className="ml-3 text-sm text-gray-400">Loading items...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">
            {search ? "No items match your search" : "No items found"}
          </div>
        ) : (
          filteredItems.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              isSelected={selectedId === item.id}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}
