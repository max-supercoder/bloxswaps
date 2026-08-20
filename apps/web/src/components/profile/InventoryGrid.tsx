"use client";

import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import { Card, ListBox, SearchField, Select } from "@heroui/react";
import { CubeIcon } from "@phosphor-icons/react";
import { Decimal } from "decimal.js";
import { useTranslations } from "next-intl";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { VirtuosoGrid } from "react-virtuoso";
import ReadOnlyItemCard from "./ReadOnlyItemCard";

type SortId =
  | "price_high"
  | "price_low"
  | "name_asc"
  | "name_desc"
  | "qty_high";

const SORT_OPTIONS = [
  { id: "price_high", labelKey: "SORT.PRICE_HIGH" },
  { id: "price_low", labelKey: "SORT.PRICE_LOW" },
  { id: "name_asc", labelKey: "SORT.NAME_ASC" },
  { id: "name_desc", labelKey: "SORT.NAME_DESC" },
  { id: "qty_high", labelKey: "SORT.QTY_HIGH" },
] as const satisfies readonly { id: SortId; labelKey: string }[];

function sortItems(
  items: InventoryItemDetailsResponseDto[],
  sortId: SortId,
): InventoryItemDetailsResponseDto[] {
  return [...items].sort((a, b) => {
    switch (sortId) {
      case "price_high": {
        const pa = new Decimal(a.currentPrices?.sellPrice ?? 0);
        const pb = new Decimal(b.currentPrices?.sellPrice ?? 0);
        return pb.comparedTo(pa);
      }
      case "price_low": {
        const pa = new Decimal(a.currentPrices?.sellPrice ?? 0);
        const pb = new Decimal(b.currentPrices?.sellPrice ?? 0);
        return pa.comparedTo(pb);
      }
      case "name_asc":
        return a.displayName.localeCompare(b.displayName);
      case "name_desc":
        return b.displayName.localeCompare(a.displayName);
      case "qty_high":
        return (b.userQuantity ?? 0) - (a.userQuantity ?? 0);
      default:
        return 0;
    }
  });
}

const GridList = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>((props, ref) => (
  <div
    ref={ref}
    {...props}
    className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] [&>*]:aspect-square gap-0.5"
  />
));
GridList.displayName = "GridList";

const GridItem: React.FC<React.HTMLAttributes<HTMLDivElement>> = (props) => (
  <div {...props} className="h-full w-full overflow-hidden" />
);

export default function InventoryGrid({
  inventory,
  scrollParent,
}: {
  inventory: InventoryItemDetailsResponseDto[];
  // Set when the grid sits in its own scroll container (the admin panel) rather than the page
  scrollParent?: HTMLElement;
}) {
  const t = useTranslations("PUBLIC_PROFILE");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortId>("price_high");
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => setDebouncedSearch(value), 200);
  }, []);

  const filteredInventory = useMemo(() => {
    if (!inventory.length) return [];

    let filtered = inventory;
    if (debouncedSearch) {
      const query = debouncedSearch.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.displayName.toLowerCase().includes(query) ||
          item.type.toLowerCase().includes(query) ||
          item.rarity.toLowerCase().includes(query),
      );
    }

    return sortItems(filtered, sortBy);
  }, [inventory, debouncedSearch, sortBy]);

  const selectTriggerClassName =
    "flex h-8 min-h-8 items-center rounded-md border border-border/50 bg-overlay text-white transition-colors data-[hover=true]:border-accent/70 data-[focus-visible=true]:ring-0";
  const selectValueClassName = "text-xs text-white";
  const selectIndicatorClassName = "text-white/60";
  const selectPopoverClassName =
    "border border-border/50 bg-overlay text-white";
  const listBoxClassName = "text-white";

  return (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <CubeIcon className="h-5 w-5 text-accent" weight="duotone" />
          <h2 className="text-lg font-semibold text-white">{t("INVENTORY")}</h2>
          <span className="text-xs text-gray-500 ml-1">
            ({filteredInventory.length}
            {debouncedSearch && ` / ${inventory.length}`})
          </span>
        </div>

        {inventory.length > 0 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <SearchField
              aria-label={t("SEARCH_ARIA")}
              className="w-full max-w-[200px]"
              value={searchQuery}
              onChange={handleSearchChange}
            >
              <SearchField.Group className="flex h-8 items-center rounded-md border border-border/50 bg-overlay transition-colors focus-within:border-accent/70">
                <SearchField.SearchIcon className="ms-3 h-3.5 w-3.5 text-gray-400" />
                <SearchField.Input
                  className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-xs text-white outline-none placeholder:text-white/40"
                  placeholder={t("SEARCH_PLACEHOLDER")}
                />
                {searchQuery ? (
                  <SearchField.ClearButton
                    aria-label={t("CLEAR_SEARCH")}
                    className="me-2 h-6 w-6 rounded text-white/50 transition-colors hover:text-white"
                    onPress={() => handleSearchChange("")}
                  />
                ) : null}
              </SearchField.Group>
            </SearchField>
            <Select
              aria-label={t("SORT_ARIA")}
              className="w-full max-w-[180px]"
              fullWidth
              value={sortBy}
              selectionMode="single"
              variant="secondary"
              onChange={(value) => {
                const nextKey = Array.isArray(value) ? value[0] : value;
                if (
                  typeof nextKey === "string" &&
                  SORT_OPTIONS.some((opt) => opt.id === nextKey)
                ) {
                  setSortBy(nextKey as SortId);
                }
              }}
            >
              <Select.Trigger className={selectTriggerClassName}>
                <Select.Value className={selectValueClassName} />
                <Select.Indicator className={selectIndicatorClassName} />
              </Select.Trigger>
              <Select.Popover className={selectPopoverClassName}>
                <ListBox className={listBoxClassName}>
                  {SORT_OPTIONS.map((opt) => (
                    <ListBox.Item
                      key={opt.id}
                      id={opt.id}
                      textValue={t(opt.labelKey)}
                    >
                      {t(opt.labelKey)}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        )}
      </div>

      {inventory.length > 0 ? (
        filteredInventory.length > 0 ? (
          <VirtuosoGrid
            components={{
              List: GridList,
              Item: GridItem,
            }}
            customScrollParent={scrollParent}
            itemContent={(index) => {
              const item = filteredInventory[index];
              if (!item) return null;
              return <ReadOnlyItemCard item={item} />;
            }}
            overscan={200}
            totalCount={filteredInventory.length}
            useWindowScroll={!scrollParent}
          />
        ) : (
          <Card className="p-8 bg-overlay border border-border/50 rounded-xl text-center">
            <p className="text-gray-400">{t("SEARCH_EMPTY")}</p>
          </Card>
        )
      ) : (
        <Card className="p-8 bg-overlay border border-border/50 rounded-xl text-center">
          <p className="text-gray-400">{t("NO_INVENTORY")}</p>
        </Card>
      )}
    </>
  );
}
