"use client";

import type { InventoryItemDetailsResponseDto } from "@bloxswaps/dto";
import { Card, ListBox, SearchField, Select } from "@heroui/react";
import { CubeIcon } from "@phosphor-icons/react";
import PaginationFooter from "@web/src/components/value-sheet/PaginationFooter";
import { itemSeoName } from "@web/src/components/value-sheet/utils";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReadOnlyItemCard from "./_components/ReadOnlyItemCard";
import { INVENTORY_PAGE_SIZE, paginate, type SortId, sortItems } from "./utils";

const SORT_OPTIONS: { id: SortId; label: string }[] = [
  { id: "price_high", label: "Price: High to Low" },
  { id: "price_low", label: "Price: Low to High" },
  { id: "name_asc", label: "Name: A-Z" },
  { id: "name_desc", label: "Name: Z-A" },
  { id: "qty_high", label: "Quantity: High to Low" },
];

// Plain grid rather than a virtualised one so every card on the page ships in the HTML.
export default function PublicProfileClient({
  inventory,
  initialPage,
}: {
  inventory: InventoryItemDetailsResponseDto[];
  initialPage: number;
}) {
  const t = useTranslations("PUBLIC_PROFILE");
  const tSearch = useTranslations("PAGES.VALUE_SHEET.DETAIL_PAGE");
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortId>("price_high");
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(initialPage);

  useEffect(() => {
    setCurrentPage(initialPage);
  }, [initialPage]);

  const filteredInventory = useMemo(() => {
    if (!inventory.length) return [];

    let filtered = inventory;
    if (debouncedSearch) {
      const query = debouncedSearch.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          itemSeoName(item).toLowerCase().includes(query) ||
          item.type.toLowerCase().includes(query) ||
          item.rarity.toLowerCase().includes(query),
      );
    }

    return sortItems(filtered, sortBy);
  }, [inventory, debouncedSearch, sortBy]);

  const {
    page,
    pageCount,
    items: pagedInventory,
  } = paginate(filteredInventory, currentPage);

  const buildHrefForPage = (next: number) =>
    (next <= 1 ? pathname : `${pathname}?page=${next}`) as Route;

  // Filtering re-flows the grid, so a stale page number would land on an empty slice.
  const resetToFirstPage = useCallback(() => {
    if (currentPage === 1) return;
    setCurrentPage(1);
    router.replace(pathname as Route, { scroll: false });
  }, [currentPage, pathname, router]);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      searchTimeoutRef.current = setTimeout(() => {
        setDebouncedSearch(value);
        resetToFirstPage();
      }, 200);
    },
    [resetToFirstPage],
  );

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
              aria-label="Search items"
              className="w-full max-w-[200px]"
              value={searchQuery}
              onChange={handleSearchChange}
            >
              <SearchField.Group className="flex h-8 items-center rounded-md border border-border/50 bg-overlay transition-colors focus-within:border-accent/70">
                <SearchField.SearchIcon className="ms-3 h-3.5 w-3.5 text-gray-400" />
                <SearchField.Input
                  className="min-w-0 flex-1 bg-transparent px-3 py-1.5 text-xs text-white outline-none placeholder:text-white/40"
                  placeholder={tSearch("SEARCH_PLACEHOLDER")}
                />
                {searchQuery ? (
                  <SearchField.ClearButton
                    aria-label="Clear search"
                    className="me-2 h-6 w-6 rounded text-white/50 transition-colors hover:text-white"
                    onPress={() => handleSearchChange("")}
                  />
                ) : null}
              </SearchField.Group>
            </SearchField>
            <Select
              aria-label="Sort inventory"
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
                  resetToFirstPage();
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
                      textValue={opt.label}
                    >
                      {opt.label}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>
        )}
      </div>

      {filteredInventory.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] [&>*]:aspect-square gap-0.5">
            {pagedInventory.map((item) => (
              <ReadOnlyItemCard key={item.id} item={item} />
            ))}
          </div>
          <PaginationFooter
            filteredCount={filteredInventory.length}
            page={page}
            pageCount={pageCount}
            pagedCount={pagedInventory.length}
            pageSize={INVENTORY_PAGE_SIZE}
            pageSizeOptions={[INVENTORY_PAGE_SIZE]}
            getPageHref={buildHrefForPage}
          />
        </div>
      ) : (
        <Card className="p-8 bg-overlay border border-border/50 rounded-xl text-center">
          <p className="text-gray-400">
            {inventory.length > 0 ? tSearch("SEARCH_EMPTY") : t("NO_INVENTORY")}
          </p>
        </Card>
      )}
    </>
  );
}
