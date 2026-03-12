"use client";

import { Card, Input, Select, SelectItem } from "@heroui/react";
import { CubeIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import type { InventoryItem } from "@web/src/@types/api.responses";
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

const SORT_OPTIONS: { id: SortId; label: string }[] = [
  { id: "price_high", label: "Price: High to Low" },
  { id: "price_low", label: "Price: Low to High" },
  { id: "name_asc", label: "Name: A-Z" },
  { id: "name_desc", label: "Name: Z-A" },
  { id: "qty_high", label: "Quantity: High to Low" },
];

function sortItems(items: InventoryItem[], sortId: SortId): InventoryItem[] {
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
    className="grid grid-cols-4 xs:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 2xl:grid-cols-8 auto-rows-[8rem] gap-0.5"
  />
));
GridList.displayName = "GridList";

const GridItem: React.FC<React.HTMLAttributes<HTMLDivElement>> = (props) => (
  <div {...props} className="h-full w-full overflow-hidden" />
);

export default function InventoryGrid({
  inventory,
}: {
  inventory: InventoryItem[];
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
            <Input
              classNames={{
                base: "max-w-[200px]",
                inputWrapper:
                  "bg-[#0A0A0B] border border-[#1A1A1D]/50 h-8 min-h-8",
                input: "text-xs text-white",
              }}
              placeholder="Search items..."
              size="sm"
              startContent={
                <MagnifyingGlassIcon className="text-gray-400" size={14} />
              }
              value={searchQuery}
              onValueChange={handleSearchChange}
            />
            <Select
              classNames={{
                base: "max-w-[180px]",
                trigger: "bg-[#0A0A0B] border border-[#1A1A1D]/50 h-8 min-h-8",
                value: "text-xs text-white",
              }}
              selectedKeys={[sortBy]}
              size="sm"
              onSelectionChange={(keys) => {
                const key = Array.from(keys)[0] as SortId;
                if (key) setSortBy(key);
              }}
            >
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.id}>{opt.label}</SelectItem>
              ))}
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
            itemContent={(index) => {
              const item = filteredInventory[index];
              if (!item) return null;
              return <ReadOnlyItemCard item={item} />;
            }}
            overscan={200}
            totalCount={filteredInventory.length}
            useWindowScroll
          />
        ) : (
          <Card className="p-8 bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-xl text-center">
            <p className="text-gray-400">No items match your search</p>
          </Card>
        )
      ) : (
        <Card className="p-8 bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-xl text-center">
          <p className="text-gray-400">{t("NO_INVENTORY")}</p>
        </Card>
      )}
    </>
  );
}
