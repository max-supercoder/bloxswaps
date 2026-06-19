"use client";

import type { ItemSupplyResponseDto } from "@bloxswaps/dto";
import { cn, Drawer } from "@heroui/react";
import { CaretDoubleRightIcon } from "@phosphor-icons/react";
import type { Href } from "@web/data/Navigation";
import { Breadcrumbs } from "@web/src/components/Breadcrumbs";
import PaginationFooter from "@web/src/components/value-sheet/PaginationFooter";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import type { Locale } from "@web/src/i18n/utils";
import type { BreadcrumbItem } from "@web/src/types/breadcrumbs";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import ItemDatabaseFilterBar from "./_components/ItemDatabaseFilterBar";
import ItemDatabaseSidebar from "./_components/ItemDatabaseSidebar";
import ItemDatabaseTable, {
  type SortDir,
  type SortKey,
} from "./_components/ItemDatabaseTable";

type Props = {
  items: ItemSupplyResponseDto[];
  initialPage?: number;
};

// Grid-friendly page sizes — 24 fills a desktop block, 10 keeps mobile light
const PAGE_SIZE_OPTIONS = [10, 24, 48, 96] as const;

export default function Client({ items, initialPage = 1 }: Props) {
  const locale = useLocale() as Locale;
  const t = useTranslations("PAGES.ITEM_DATABASE");
  const tFilters = useTranslations("PAGES.ITEM_DATABASE.FILTERS");
  const tb = useTranslations("COMMON.BREADCRUMBS");

  const [query, setQuery] = useState("");
  const [debouncedQuery] = useDebounce(query, 300);
  const [selectedRarities, setSelectedRarities] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>("supply");
  const [dir, setDir] = useState<SortDir>("desc");

  // Totals reflect the whole database, independent of the active filters
  const { uniqueItems, totalCopies } = useMemo(() => {
    let unique = 0;
    let copies = 0;
    for (const item of items) {
      if (item.circulatingSupply > 0) unique += 1;
      copies += item.circulatingSupply;
    }
    return { uniqueItems: unique, totalCopies: copies };
  }, [items]);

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
      const raritySet = new Set(selectedRarities.map((r) => r.toUpperCase()));
      const chromaSelected = raritySet.has("CHROMA");
      out = out.filter((i) => {
        if (i.chroma) return chromaSelected;
        return raritySet.has((i.rarity || "").toUpperCase());
      });
    }

    if (selectedTypes.length) {
      const typeSet = new Set(selectedTypes.map((s) => s.toLowerCase()));
      out = out.filter((i) => typeSet.has((i.type || "").toLowerCase()));
    }

    out = [...out].sort((a, b) => {
      switch (sort) {
        case "name":
          return dir === "asc"
            ? a.displayName.localeCompare(b.displayName)
            : b.displayName.localeCompare(a.displayName);
        case "holders":
          return dir === "asc"
            ? a.holderCount - b.holderCount
            : b.holderCount - a.holderCount;
        default:
          return dir === "asc"
            ? a.circulatingSupply - b.circulatingSupply
            : b.circulatingSupply - a.circulatingSupply;
      }
    });

    return out;
  }, [items, debouncedQuery, selectedRarities, selectedTypes, sort, dir]);

  // Pagination — initial page from the server (?page=N)
  const router = useRouter();
  const pathname = usePathname();

  const deviceType = useDeviceType();
  const [pageSize, setPageSize] = useState(10);
  const [pageSizeTouched, setPageSizeTouched] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  useEffect(() => {
    setCurrentPage(initialPage);
  }, [initialPage]);

  // Default rows per page by device until the user picks a size explicitly
  useEffect(() => {
    if (pageSizeTouched || !deviceType) return;
    setPageSize(deviceType === "mobile" ? 10 : 24);
  }, [deviceType, pageSizeTouched]);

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

  const withPageReset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      resetToFirstPage();
    };

  const handleQueryChange = withPageReset(setQuery);
  const handleRarityChange = withPageReset(setSelectedRarities);
  const handleTypesChange = withPageReset(setSelectedTypes);
  const handleSortChange = withPageReset(setSort);
  const handleDirChange = withPageReset(setDir);

  const handleReset = () => {
    setQuery("");
    setSelectedRarities([]);
    setSelectedTypes([]);
    setSort("supply");
    setDir("desc");
    resetToFirstPage();
  };

  const filterCount =
    (query ? 1 : 0) + selectedRarities.length + selectedTypes.length;

  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  useEffect(() => {
    setDrawerMounted(true);
  }, []);

  const sidebarProps = {
    items,
    query,
    selectedRarities,
    selectedTypes,
    onQueryChange: handleQueryChange,
    onRarityChange: handleRarityChange,
    onTypesChange: handleTypesChange,
  };

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: tb("HOME"), href: "/" as Href },
    { label: t("TITLE"), href: "/item-database" as Href },
  ];

  return (
    <div className="mx-auto max-w-480 px-4 py-3 sm:px-6 sm:py-4 lg:px-12">
      <div className="flex flex-col gap-3 xl:gap-4">
        <div className="border-b border-separator pb-3">
          <Breadcrumbs items={breadcrumbItems} locale={locale} />
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="text-xl font-semibold leading-6 text-white sm:text-2xl">
                {t("TITLE")}
              </h1>
              <p className="text-xs leading-6 text-white/60 sm:text-sm">
                {t("SUBTITLE")}
              </p>
            </div>
            <div className="flex items-center gap-5">
              <Stat value={uniqueItems} label={t("TOTALS.UNIQUE_ITEMS")} />
              <div className="h-8 w-px bg-white/10" />
              <Stat value={totalCopies} label={t("TOTALS.TOTAL_COPIES")} />
            </div>
          </div>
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
              "hidden xl:block xl:overflow-hidden xl:border-e xl:border-separator xl:pe-4 xl:transition-opacity xl:duration-200 xl:ease-[cubic-bezier(0.25,1,0.5,1)] xl:[contain:layout_paint] motion-reduce:xl:transition-none",
              isSidebarCollapsed
                ? "xl:pointer-events-none xl:opacity-0"
                : "xl:opacity-100",
            )}
            aria-hidden={isSidebarCollapsed}
          >
            <ItemDatabaseSidebar {...sidebarProps} />
          </div>

          <div className="relative flex min-w-0 flex-col gap-3 [contain:layout]">
            <button
              type="button"
              aria-label={
                isSidebarCollapsed ? tFilters("EXPAND") : tFilters("COLLAPSE")
              }
              className="absolute -start-3 top-1/2 z-30 hidden h-7 w-7 -translate-1/2 items-center justify-center rounded-full border border-white/10 bg-overlay text-white/50 transition-colors duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] will-change-transform hover:border-white/20 hover:bg-surface hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent xl:inline-flex motion-reduce:transition-none"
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

            <ItemDatabaseFilterBar
              query={query}
              selectedTypes={selectedTypes}
              selectedRarities={selectedRarities}
              filterCount={filterCount}
              onQueryChange={handleQueryChange}
              onTypesChange={handleTypesChange}
              onRarityChange={handleRarityChange}
              onOpenFilters={() => setIsFiltersOpen(true)}
            />

            <ItemDatabaseTable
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
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              getPageHref={buildHrefForPage}
              onPageSizeChange={(size) => {
                setPageSizeTouched(true);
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
            <Drawer.Dialog className="relative w-full max-w-sm border-s border-white/8 bg-overlay">
              <span
                aria-hidden="true"
                className="absolute start-2 top-1/2 h-12 w-1 -translate-y-1/2 rounded-full bg-white/15"
              />
              <Drawer.Body className="overflow-y-auto px-4 py-4">
                <ItemDatabaseSidebar {...sidebarProps} />
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      )}
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-end">
      <p className="text-base font-semibold leading-none tabular-nums text-white sm:text-lg">
        {value.toLocaleString()}
      </p>
      <p className="mt-1 text-[11px] tracking-wide text-white/45">{label}</p>
    </div>
  );
}
