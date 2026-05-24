"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { cn, Drawer } from "@heroui/react";
import { CaretDoubleRightIcon } from "@phosphor-icons/react";
import FilterBar from "@web/src/components/value-sheet/FilterBar";
import ItemsTable from "@web/src/components/value-sheet/ItemsTable";
import PageHeader from "@web/src/components/value-sheet/PageHeader";
import PaginationFooter from "@web/src/components/value-sheet/PaginationFooter";
import SidebarFilters, {
  type SortDir,
  type SortKey,
} from "@web/src/components/value-sheet/SidebarFilters";
import type { Locale } from "@web/src/i18n/utils";
import Decimal from "decimal.js";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";

const parsePageParam = (raw: string | null) => {
  const n = parseInt(raw ?? "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
};

type Props = {
  items: ItemDetailsQuantityResponseDto[];
  initialRarity?: string;
};

export default function Client({ items, initialRarity }: Props) {
  const [query, setQuery] = useState("");
  const [selectedRarities, setSelectedRarities] = useState<string[]>(() =>
    initialRarity ? [initialRarity] : [],
  );
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>(() => "market");
  const [dir, setDir] = useState<SortDir>(() => "desc");
  const [debouncedQuery] = useDebounce(query, 300);

  const locale = useLocale() as Locale;
  const tFilters = useTranslations("PAGES.VALUE_SHEET.FILTERS");

  const priceBounds = useMemo<[number, number]>(() => {
    if (items.length === 0) return [0, 0];
    let lo = Number.POSITIVE_INFINITY;
    let hi = 0;
    for (const item of items) {
      const raw = item.currentPrices?.marketPrice;
      if (raw === null || raw === undefined) continue;
      const n = new Decimal(raw).toNumber();
      if (!Number.isFinite(n)) continue;
      if (n < lo) lo = n;
      if (n > hi) hi = n;
    }
    if (!Number.isFinite(lo)) lo = 0;
    return [Math.floor(lo), Math.ceil(hi)];
  }, [items]);

  const [priceRange, setPriceRange] = useState<[number, number]>(priceBounds);
  useEffect(() => {
    setPriceRange(priceBounds);
  }, [priceBounds]);

  const filtered = useMemo(() => {
    let out = items;
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((i) => {
        const name = i.displayName.toLowerCase();
        return i.chroma ? `chroma ${name}`.includes(q) : name.includes(q);
      });
    }
    if (selectedRarities.length) {
      const raritySet = new Set(selectedRarities.map((r) => r.toLowerCase()));
      const chromaSelected = raritySet.has("chroma");
      out = out.filter((i) => {
        if (i.chroma) return chromaSelected;
        return raritySet.has((i.rarity || "").toLowerCase());
      });
    }
    if (selectedTypes.length) {
      const typeSet = new Set(selectedTypes.map((t) => t.toLowerCase()));
      out = out.filter((i) => typeSet.has((i.type || "").toLowerCase()));
    }
    if (
      priceBounds[1] > priceBounds[0] &&
      (priceRange[0] > priceBounds[0] || priceRange[1] < priceBounds[1])
    ) {
      out = out.filter((i) => {
        const raw = i.currentPrices?.marketPrice;
        if (raw === null || raw === undefined) return false;
        const n = new Decimal(raw).toNumber();
        return n >= priceRange[0] && n <= priceRange[1];
      });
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
  }, [
    items,
    debouncedQuery,
    selectedRarities,
    selectedTypes,
    sort,
    dir,
    priceBounds[0],
    priceBounds[1],
    priceRange[0],
    priceRange[1],
  ]);

  // Pagination — the URL (?page=N)
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [pageSize, setPageSize] = useState(10);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const requestedPage = parsePageParam(searchParams.get("page"));
  const page = Math.min(requestedPage, pageCount);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const buildHrefForPage = (next: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next <= 1) params.delete("page");
    else params.set("page", String(next));
    const qs = params.toString();
    return (qs ? `${pathname}?${qs}` : pathname) as Route;
  };

  const goToPage = (next: number) => {
    router.push(buildHrefForPage(next), { scroll: false });
  };

  const resetToFirstPage = () => {
    router.replace(buildHrefForPage(1), { scroll: false });
  };

  // Wrap a filter setter so changing the value also returns the user to page 1.
  const withPageReset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      resetToFirstPage();
    };

  const handleQueryChange = withPageReset(setQuery);
  const handleRarityChange = withPageReset(setSelectedRarities);
  const handleTypesChange = withPageReset(setSelectedTypes);
  const handlePriceChange = withPageReset(setPriceRange);
  const handleSortChange = withPageReset(setSort);
  const handleDirChange = withPageReset(setDir);

  const handleReset = () => {
    setQuery("");
    setSelectedRarities([]);
    setSelectedTypes([]);
    setPriceRange(priceBounds);
    setSort("market");
    setDir("desc");
    resetToFirstPage();
  };

  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  useEffect(() => {
    setDrawerMounted(true);
  }, []);

  const priceFilterActive =
    priceBounds[1] > priceBounds[0] &&
    (priceRange[0] > priceBounds[0] || priceRange[1] < priceBounds[1]);
  const filterCount =
    (query ? 1 : 0) +
    selectedRarities.length +
    selectedTypes.length +
    (priceFilterActive ? 1 : 0);

  const filterProps = {
    items,
    query,
    selectedRarities,
    selectedTypes,
    priceRange,
    priceBounds,
    onQueryChange: handleQueryChange,
    onRarityChange: handleRarityChange,
    onTypesChange: handleTypesChange,
    onPriceChange: handlePriceChange,
  };

  return (
    <div className="px-4 sm:px-6 lg:px-12 py-3 sm:py-4 mx-auto max-w-480">
      <div className="flex flex-col gap-3 xl:gap-4">
        <div className="pb-3 border-b border-separator">
          <PageHeader locale={locale} rarity={initialRarity} />
        </div>
        <div
          className="flex flex-col gap-3 xl:grid xl:grid-cols-[var(--sb-w)_minmax(0,1fr)] xl:items-stretch xl:transition-[grid-template-columns] xl:duration-200 xl:ease-[cubic-bezier(0.25,1,0.5,1)] xl:will-change-[grid-template-columns] motion-reduce:xl:transition-none"
          style={
            {
              "--sb-w": isSidebarCollapsed ? "0rem" : "18rem",
            } as React.CSSProperties
          }
        >
          <div
            className={cn(
              "hidden xl:block xl:overflow-hidden xl:pe-4 xl:border-e xl:border-separator xl:transition-opacity xl:duration-200 xl:ease-[cubic-bezier(0.25,1,0.5,1)] xl:[contain:layout_paint] motion-reduce:xl:transition-none",
              isSidebarCollapsed
                ? "xl:opacity-0 xl:pointer-events-none"
                : "xl:opacity-100",
            )}
            aria-hidden={isSidebarCollapsed}
          >
            <SidebarFilters {...filterProps} />
          </div>
          <div className="relative flex flex-col gap-3 min-w-0 [contain:layout]">
            <button
              type="button"
              aria-label={
                isSidebarCollapsed ? tFilters("EXPAND") : tFilters("COLLAPSE")
              }
              className="hidden xl:inline-flex absolute top-1/2 -start-3 -translate-1/2 z-30 h-7 w-7 items-center justify-center rounded-full bg-overlay border border-white/10 text-white/50 hover:text-white hover:bg-surface hover:border-white/20 transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent will-change-transform"
              onClick={() => setIsSidebarCollapsed((c) => !c)}
            >
              <CaretDoubleRightIcon
                size={14}
                className={cn(
                  "transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none",
                  isSidebarCollapsed
                    ? "rtl:rotate-180"
                    : "rotate-180 rtl:rotate-0",
                )}
              />
            </button>
            <FilterBar
              query={query}
              selectedTypes={selectedTypes}
              selectedRarities={selectedRarities}
              priceRange={priceRange}
              priceBounds={priceBounds}
              filterCount={filterCount}
              onQueryChange={handleQueryChange}
              onTypesChange={handleTypesChange}
              onRarityChange={handleRarityChange}
              onPriceChange={handlePriceChange}
              onOpenFilters={() => setIsFiltersOpen(true)}
            />
            <ItemsTable
              items={paged}
              sort={sort}
              dir={dir}
              hasActiveFilters={filterCount > 0}
              onSortChange={handleSortChange}
              onDirChange={handleDirChange}
              onResetFilters={handleReset}
            />
            <PaginationFooter
              filteredCount={filtered.length}
              page={page}
              pageCount={pageCount}
              pagedCount={paged.length}
              pageSize={pageSize}
              pageSizeOptions={[10]}
              onPageChange={goToPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                resetToFirstPage();
              }}
            />
          </div>
        </div>
      </div>

      {drawerMounted && (
        <Drawer.Backdrop
          className="xl:hidden"
          isOpen={isFiltersOpen}
          onOpenChange={setIsFiltersOpen}
        >
          <Drawer.Content placement="right">
            <Drawer.Dialog className="relative bg-overlay w-full max-w-sm border-s border-white/8">
              <span
                aria-hidden="true"
                className="absolute start-2 top-1/2 h-12 w-1 -translate-y-1/2 rounded-full bg-white/15"
              />
              <Drawer.Body className="px-4 py-4 overflow-y-auto">
                <SidebarFilters {...filterProps} />
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      )}
    </div>
  );
}
