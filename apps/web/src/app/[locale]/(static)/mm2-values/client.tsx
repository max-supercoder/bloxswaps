"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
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
import { useRouter as useLocalizedRouter } from "@web/src/i18n/navigation";
import type { Locale } from "@web/src/i18n/utils";
import Decimal from "decimal.js";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import CategoryLinks from "./_components/CategoryLinks";

type Props = {
  items: ValueSheetItemResponseDto[];
  trendingIds?: string[];
  initialRarity?: string;
  initialType?: string;
  initialPage?: number;
};

export default function Client({
  items,
  trendingIds,
  initialRarity,
  initialType,
  initialPage = 1,
}: Props) {
  const [query, setQuery] = useState("");
  const [selectedRarities, setSelectedRarities] = useState<string[]>(() =>
    initialRarity ? [initialRarity] : [],
  );
  const [selectedTypes, setSelectedTypes] = useState<string[]>(() =>
    initialType ? [initialType] : [],
  );
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>(() => "market");
  const [dir, setDir] = useState<SortDir>(() => "desc");
  const [showTrendingOnly, setShowTrendingOnly] = useState(false);
  const [debouncedQuery] = useDebounce(query, 300);

  const trendingSet = useMemo(() => new Set(trendingIds ?? []), [trendingIds]);
  const trendingCount = useMemo(
    () => items.reduce((n, i) => (trendingSet.has(i.id) ? n + 1 : n), 0),
    [items, trendingSet],
  );

  const locale = useLocale() as Locale;
  const tFilters = useTranslations("PAGES.VALUE_SHEET.FILTERS");

  // Totals reflect the whole list, independent of the active filters
  const { uniqueItems, totalCopies } = useMemo(() => {
    let unique = 0;
    let copies = 0;
    for (const item of items) {
      if (item.circulatingSupply > 0) unique += 1;
      copies += item.circulatingSupply;
    }
    return { uniqueItems: unique, totalCopies: copies };
  }, [items]);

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
    setPriceRange([priceBounds[0], priceBounds[1]]);
  }, [priceBounds[0], priceBounds[1]]);

  const filtered = useMemo(() => {
    let out = items;
    if (showTrendingOnly) {
      out = out.filter((i) => trendingSet.has(i.id));
    }
    if (debouncedQuery.trim()) {
      const q = debouncedQuery.toLowerCase();
      out = out.filter((i) => {
        const name = i.displayName.toLowerCase();
        return i.chroma ? `chroma ${name}`.includes(q) : name.includes(q);
      });
    }
    // Rarity and seasonal event both match against the item's rarity value, so
    // combine them as a union — an item passes when it satisfies either selection.
    if (selectedRarities.length || selectedSeasons.length) {
      const raritySet = new Set(selectedRarities.map((r) => r.toLowerCase()));
      const chromaSelected = raritySet.has("chroma");
      const seasonSet = new Set(selectedSeasons.map((s) => s.toLowerCase()));
      out = out.filter((i) => {
        const r = (i.rarity || "").toLowerCase();
        const matchesRarity = i.chroma ? chromaSelected : raritySet.has(r);
        const matchesSeason = !i.chroma && seasonSet.has(r);
        return (
          (selectedRarities.length > 0 && matchesRarity) ||
          (selectedSeasons.length > 0 && matchesSeason)
        );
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

    const marketValue = (i: ValueSheetItemResponseDto) =>
      new Decimal(i.currentPrices ? (i.currentPrices.marketPrice ?? 0) : 0);
    const demandValue = (i: ValueSheetItemResponseDto) => {
      const value = i.currentPrices?.demand;
      return typeof value === "number" && !Number.isNaN(value) ? value : null;
    };
    const changeValue = (i: ValueSheetItemResponseDto) => {
      const value = i.priceChange24h;
      if (value === null || value === undefined) return null;
      const n = new Decimal(value).toNumber();
      return Number.isFinite(n) ? n : null;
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
        case "change": {
          const aChange = changeValue(a);
          const bChange = changeValue(b);
          if (aChange === null && bChange === null) return 0;
          if (aChange === null) return 1;
          if (bChange === null) return -1;
          return dir === "asc" ? aChange - bChange : bChange - aChange;
        }
        case "supply":
          return dir === "asc"
            ? a.circulatingSupply - b.circulatingSupply
            : b.circulatingSupply - a.circulatingSupply;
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
    selectedSeasons,
    selectedTypes,
    showTrendingOnly,
    trendingSet,
    sort,
    dir,
    priceBounds[0],
    priceBounds[1],
    priceRange[0],
    priceRange[1],
  ]);

  // Pagination — initial page comes from the server (?page=N parsed in page.tsx);
  // mirror it in local state so resets are instant instead of waiting on the URL round-trip.
  const router = useRouter();
  const pathname = usePathname();
  const localizedRouter = useLocalizedRouter();

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(initialPage);
  useEffect(() => {
    setCurrentPage(initialPage);
  }, [initialPage]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(currentPage, pageCount);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const buildHrefForPage = (next: number) => {
    const href = next <= 1 ? pathname : `${pathname}?page=${next}`;
    return href as Route;
  };

  const resetToFirstPage = () => {
    if (currentPage === 1) return;
    setCurrentPage(1);
    router.replace(buildHrefForPage(1), { scroll: false });
  };

  // Wrap a filter setter so changing the value also returns the user to page 1.
  const withPageReset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      resetToFirstPage();
    };

  // When the URL seeded a filter (e.g. /mm2-values/gun), removing that
  // filter should leave the seeded page rather than sit on it with no chip.
  const goToValuesRoot = () => {
    localizedRouter.replace("/mm2-values");
  };

  const handleQueryChange = withPageReset(setQuery);
  const handleRarityChange = (next: string[]) => {
    setSelectedRarities(next);
    if (
      initialRarity &&
      !next.some((r) => r.toLowerCase() === initialRarity.toLowerCase())
    ) {
      goToValuesRoot();
      return;
    }
    resetToFirstPage();
  };
  const handleTypesChange = (next: string[]) => {
    setSelectedTypes(next);
    if (
      initialType &&
      !next.some((t) => t.toLowerCase() === initialType.toLowerCase())
    ) {
      goToValuesRoot();
      return;
    }
    resetToFirstPage();
  };
  const handleSeasonsChange = withPageReset(setSelectedSeasons);
  const handlePriceChange = withPageReset(setPriceRange);
  const handleSortChange = withPageReset(setSort);
  const handleDirChange = withPageReset(setDir);
  const handleTrendingChange = withPageReset(setShowTrendingOnly);

  const handleReset = () => {
    setQuery("");
    setSelectedRarities([]);
    setSelectedSeasons([]);
    setSelectedTypes([]);
    setPriceRange(priceBounds);
    setShowTrendingOnly(false);
    setSort("market");
    setDir("desc");
    if (initialRarity || initialType) {
      goToValuesRoot();
      return;
    }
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
    selectedSeasons.length +
    selectedTypes.length +
    (priceFilterActive ? 1 : 0) +
    (showTrendingOnly ? 1 : 0);

  const filterProps = {
    items,
    query,
    selectedRarities,
    selectedSeasons,
    selectedTypes,
    priceRange,
    priceBounds,
    showTrendingOnly,
    trendingCount,
    onQueryChange: handleQueryChange,
    onRarityChange: handleRarityChange,
    onSeasonsChange: handleSeasonsChange,
    onTypesChange: handleTypesChange,
    onPriceChange: handlePriceChange,
    onTrendingChange: handleTrendingChange,
  };

  return (
    <div className="px-4 sm:px-6 lg:px-12 py-3 sm:py-4 mx-auto max-w-480">
      <div className="flex flex-col gap-3 xl:gap-4">
        <div className="pb-3 border-b border-separator">
          <PageHeader
            locale={locale}
            rarity={initialRarity}
            type={initialType}
            uniqueItems={uniqueItems}
            totalCopies={totalCopies}
          />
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
            <CategoryLinks
              currentRarity={initialRarity}
              currentType={initialType}
            />
            <div className={cn(filterCount === 0 && "xl:hidden")}>
              <FilterBar
                query={query}
                selectedTypes={selectedTypes}
                selectedRarities={selectedRarities}
                selectedSeasons={selectedSeasons}
                priceRange={priceRange}
                priceBounds={priceBounds}
                showTrendingOnly={showTrendingOnly}
                filterCount={filterCount}
                onQueryChange={handleQueryChange}
                onTypesChange={handleTypesChange}
                onRarityChange={handleRarityChange}
                onSeasonsChange={handleSeasonsChange}
                onPriceChange={handlePriceChange}
                onTrendingChange={handleTrendingChange}
                onOpenFilters={() => setIsFiltersOpen(true)}
              />
            </div>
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
              getPageHref={buildHrefForPage}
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
