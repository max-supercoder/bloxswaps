"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import FiltersBar, {
  type SortDir,
  type SortKey,
} from "@web/src/components/value-sheet/FiltersBar";
import ItemsTable from "@web/src/components/value-sheet/ItemsTable";
import PageHeader from "@web/src/components/value-sheet/PageHeader";
import PaginationFooter from "@web/src/components/value-sheet/PaginationFooter";
import type { Locale } from "@web/src/i18n/utils";
import Decimal from "decimal.js";
import { useLocale } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "use-debounce";

type Props = {
  items: ItemDetailsQuantityResponseDto[];
};

export default function Client({ items }: Props) {
  const [query, setQuery] = useState("");
  const [selectedRarities, setSelectedRarities] = useState<string[]>([]);
  const [type, setType] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>(() => "market");
  const [dir, setDir] = useState<SortDir>(() => "desc");
  const [debouncedQuery] = useDebounce(query, 300);

  const locale = useLocale() as Locale;

  const types = useMemo(
    () => Array.from(new Set(items.map((i) => i.type).filter(Boolean))).sort(),
    [items],
  );
  const rarities = useMemo(
    () =>
      Array.from(new Set(items.map((i) => i.rarity).filter(Boolean))).sort(),
    [items],
  );

  const filtered = useMemo(() => {
    let out = items;
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((i) => i.displayName.toLowerCase().includes(q));
    }
    if (selectedRarities.length) {
      const raritySet = new Set(selectedRarities.map((r) => r.toLowerCase()));
      out = out.filter((i) => raritySet.has((i.rarity || "").toLowerCase()));
    }
    if (type) {
      out = out.filter(
        (i) => (i.type || "").toLowerCase() === type.toLowerCase(),
      );
    }

    const marketValue = (i: ItemDetailsQuantityResponseDto) =>
      new Decimal(i.currentPrices ? (i.currentPrices.marketPrice ?? 0) : 0);
    const demandValue = (i: ItemDetailsQuantityResponseDto) => {
      const value = i.currentPrices?.demand;
      return typeof value === "number" && !Number.isNaN(value) ? value : null;
    };

    out = [...out].sort((a, b) => {
      switch (sort) {
        case "name":
          return dir === "asc"
            ? a.displayName.localeCompare(b.displayName)
            : b.displayName.localeCompare(a.displayName);
        case "demand": {
          const aDemand = demandValue(a);
          const bDemand = demandValue(b);
          if (aDemand === null && bDemand === null) return 0;
          if (aDemand === null) return 1;
          if (bDemand === null) return -1;
          return dir === "asc" ? aDemand - bDemand : bDemand - aDemand;
        }
        default:
          return dir === "asc"
            ? marketValue(a).comparedTo(marketValue(b))
            : marketValue(b).comparedTo(marketValue(a));
      }
    });

    return out;
  }, [items, debouncedQuery, selectedRarities, type, sort, dir]);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const prevFilteredRef = useRef<ItemDetailsQuantityResponseDto[]>(filtered);

  useEffect(() => {
    if (prevFilteredRef.current !== filtered) {
      setPage(1);
      prevFilteredRef.current = filtered;
    }
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));

  // Clamp or reset page when page size or filtered length changes
  useEffect(() => {
    // If current page is out of range after changes, clamp it
    setPage((p) => Math.min(Math.max(1, p), pageCount));
  }, [pageCount]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="px-4 sm:px-6 lg:px-16 py-4 sm:py-6 mx-auto max-w-480">
      <PageHeader locale={locale} />

      <div className="flex flex-col gap-6 mt-2">
        <FiltersBar
          dir={dir}
          query={query}
          rarities={rarities}
          selectedRarities={selectedRarities}
          selectedType={type}
          sort={sort}
          types={types}
          onDirChange={setDir}
          onQueryChange={setQuery}
          onRarityChange={setSelectedRarities}
          onSortChange={setSort}
          onTypeChange={setType}
        />

        <ItemsTable items={paged} />

        <PaginationFooter
          filteredCount={filtered.length}
          page={page}
          pageCount={pageCount}
          pagedCount={paged.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            // Reset to first page for UX clarity when size changes
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
