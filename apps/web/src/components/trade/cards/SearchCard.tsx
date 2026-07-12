import { Dropdown, SearchField, Tooltip, useOverlayState } from "@heroui/react";
import {
  ArrowsClockwiseIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  PushPinIcon,
  SortAscendingIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import ItemVisibilityModal from "@web/src/components/trade/modals/ItemVisibilityModal";
import MobileFilter from "@web/src/components/trade/modals/MobileFilter";
import SortModal from "@web/src/components/trade/modals/SortModal";
import GearIcon from "@web/src/components/ui/icons/GearIcon";
import { tradeInventoryKeys } from "@web/src/hooks/inventory/keys";
import {
  type InventoryViewMode,
  useSendInventorySync,
} from "@web/src/hooks/inventory/useSendInventorySync";
import { useAuthStore } from "@web/src/stores/auth";
import { useInventoryStore } from "@web/src/stores/inventory";
import {
  SORT_OPTIONS,
  type SortOption,
  useProductFiltersStore,
} from "@web/src/stores/productFilters";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import SearchModal from "../modals/SearchModal";

interface Props {
  isRight: boolean | undefined;
  tabs: string[];
  activeTab: InventoryViewMode;
  onTabChange: (tab: number) => void;
}

// Define SearchInput outside SearchCard
interface SearchInputProps {
  searchText: string;
  handleSearchChange: (value: string) => void;
}

const SearchInput = ({ searchText, handleSearchChange }: SearchInputProps) => {
  const t = useTranslations();
  return (
    <SearchField
      aria-label={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
      className="h-full w-full"
      value={searchText}
      variant="secondary"
      onChange={handleSearchChange}
    >
      <SearchField.Group className="h-full border-0 bg-transparent px-0 shadow-none">
        <SearchField.SearchIcon className="ml-0.5 text-white/30" />
        <SearchField.Input
          className="px-1 text-xs leading-3 text-white/80 placeholder:text-xs placeholder:leading-3 placeholder:text-white/30"
          placeholder={t("PAGES.TRADE.SEARCH_CARD.PLACEHOLDER")}
        />
        <SearchField.ClearButton className="h-5 w-5 min-w-5 bg-transparent! text-white/30 hover:text-white/60" />
      </SearchField.Group>
    </SearchField>
  );
};

/**
 * Search Card
 * @param isRight - Whether the search card is on the right side (Receive or Send)
 * @param tabs - The tabs to display in the dropdown, this will only show if {@access isRight} is {@code true}, should be mapped from {@link InventoryViewMode} enum
 * @param activeTab - The active tab
 * @param onTabChange - The function to call when the tab changes
 */

function SearchCard({ isRight, tabs, activeTab, onTabChange }: Props) {
  // Local state for input value - completely decoupled from store initially
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const siteInventory = useInventoryStore((s) => s.siteInventory);
  const userInventory = useInventoryStore((s) => s.userInventory);
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const t = useTranslations();
  const { isOpen: isOpenFilter, setOpen: setFilterOpen } = useOverlayState();
  const { isOpen: isOpenSort, setOpen: setSortOpen } = useOverlayState();

  // Search modal for mobile
  const { isOpen: isSearchModalOpen, setOpen: setSearchModalOpen } =
    useOverlayState();

  // Item visibility modal (gear icon)
  const { isOpen: isVisibilityOpen, setOpen: setVisibilityOpen } =
    useOverlayState();

  useSendInventorySync({ activeTab: activeTab, siteInventory, userInventory });

  const [, startTransition] = useTransition();
  const handleTabChange = useCallback(
    (index: number) => {
      startTransition(() => {
        onTabChange(index);
      });
    },
    [onTabChange],
  );

  // Get the current sort option from store
  const sortBy = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.sortBy : state.filters.send.sortBy,
  );
  // Each side sorts on its own price/stock fields
  const sortOptions = SORT_OPTIONS[isRight ? "receive" : "send"];
  // Get the selected icon using PascalCase for JSX
  const SelectedIcon = sortBy.icon ?? SortAscendingIcon;

  const { setFilters, setPinFilters } = useProductFiltersStore();
  const isPinned = useProductFiltersStore((state) =>
    isRight ? state.pinFilters.receive : state.pinFilters.send,
  );
  const side = isRight ? "APP" : "USER";

  const handleTogglePin = useCallback(() => {
    setPinFilters(side, !isPinned);
  }, [setPinFilters, side, isPinned]);
  const displayedSearchQuery = useProductFiltersStore((state) =>
    isRight
      ? state.filters.receive.displayedSearchQuery
      : state.filters.send.displayedSearchQuery,
  );

  // Only update the specific side's filter to prevent both sides from re-rendering
  const updateStoreSearch = useCallback(
    (value: string) => {
      if (isRight) {
        // Get the current filters
        const currentFilters = useProductFiltersStore.getState().filters;
        // Update only the receive side
        setFilters({
          ...currentFilters,
          receive: {
            ...currentFilters.receive,
            searchQuery: value,
          },
        });
      } else {
        // Get the current filters
        const currentFilters = useProductFiltersStore.getState().filters;
        // Update only the send side
        setFilters({
          ...currentFilters,
          send: {
            ...currentFilters.send,
            searchQuery: value,
          },
        });
      }
    },
    [isRight, setFilters],
  );

  const updateDisplayedSearchQuery = useCallback(
    (value: string) => {
      if (isRight) {
        // Get the current filters
        const currentFilters = useProductFiltersStore.getState().filters;
        // Update only the receive side
        setFilters({
          ...currentFilters,
          receive: {
            ...currentFilters.receive,
            displayedSearchQuery: value,
          },
        });
      } else {
        // Get the current filters
        const currentFilters = useProductFiltersStore.getState().filters;
        // Update only the send side
        setFilters({
          ...currentFilters,
          send: {
            ...currentFilters.send,
            displayedSearchQuery: value,
          },
        });
      }
    },
    [isRight, setFilters],
  );
  // Update sort option
  const updateSortOption = useCallback(
    (option: SortOption) => {
      if (isRight) {
        // Get the current filters
        const currentFilters = useProductFiltersStore.getState().filters;
        // Update only the receive side
        setFilters({
          ...currentFilters,
          receive: {
            ...currentFilters.receive,
            sortBy: option,
          },
        });
      } else {
        // Get the current filters
        const currentFilters = useProductFiltersStore.getState().filters;
        // Update only the send side
        setFilters({
          ...currentFilters,
          send: {
            ...currentFilters.send,
            sortBy: option,
          },
        });
      }
    },
    [isRight, setFilters],
  );

  // Handle input change with debounce
  const handleSearchChange = useCallback(
    (value: string) => {
      updateDisplayedSearchQuery(value);

      // Clear any existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Set new timer
      debounceTimerRef.current = setTimeout(() => {
        updateStoreSearch(value);
      }, 300);
    },
    [updateStoreSearch, updateDisplayedSearchQuery],
  );

  // Reload items for the current side and view
  const [isReloading, setIsReloading] = useState(false);
  const handleReloadItems = useCallback(() => {
    setIsReloading(true);
    if (isRight) {
      queryClient.refetchQueries({ queryKey: tradeInventoryKeys.siteItems });
    } else {
      if (activeTab === 0) {
        queryClient.refetchQueries({
          queryKey: tradeInventoryKeys.userInventory(userId),
        });
      } else {
        queryClient.refetchQueries({ queryKey: tradeInventoryKeys.siteItems });
      }
    }
    setTimeout(() => setIsReloading(false), 750);
  }, [isRight, activeTab, queryClient, userId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const selectedSortOptionLabel = useMemo(() => {
    const labelKey = sortOptions.find(
      (option) => option.id === sortBy.id,
    )?.labelKey;
    return labelKey ? t(labelKey) : "";
  }, [sortOptions, sortBy.id, t]);

  return (
    <>
      <div className="w-full px-2 justify-between items-center gap-1 flex h-10 min-[912px]:h-10 border-b border-white/5 min-[912px]:border-t min-[912px]:border-accent/8 min-[912px]:bg-overlay">
        {/* Mobile left: sort icon + view tabs */}
        <div className="min-[912px]:hidden flex items-center h-full min-w-0 flex-1">
          <button
            type="button"
            aria-label="sort"
            className="h-10 w-9 flex items-center justify-center text-white/20 active:text-white/50 transition-colors cursor-pointer shrink-0"
            onClick={() => setSortOpen(true)}
          >
            <SelectedIcon size={14} />
          </button>
          {!isRight && (
            <>
              <div className="w-px h-3 bg-white/6 shrink-0" />
              <div className="flex items-center h-6 rounded-md bg-white/5 p-0.5 gap-px mx-1 min-w-0 flex-1">
                {tabs.map((tab, index) => (
                  <button
                    key={tab}
                    type="button"
                    className={`h-full flex-1 px-1.5 text-[10px] font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap truncate ${
                      activeTab === index
                        ? "bg-white/10 text-white/80"
                        : "text-white/30"
                    }`}
                    onClick={() => handleTabChange(index)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Desktop: search input blends into bar */}
        <div className="hidden min-[912px]:flex justify-start items-center h-full flex-1 w-full">
          <SearchInput
            handleSearchChange={handleSearchChange}
            searchText={displayedSearchQuery}
          />
        </div>

        {/* Desktop: divider */}
        <div className="hidden min-[912px]:block w-px h-4 bg-white/6 shrink-0 mx-0.5" />

        <motion.div
          className="hidden min-[912px]:flex justify-end items-center gap-0.5 h-full"
          transition={{ duration: 0.3, ease: "easeInOut" }}
        >
          <MobileFilter
            isDrawerOpened={isOpenFilter}
            isRight={isRight}
            onClose={() => setFilterOpen(false)}
          />

          {!isRight && (
            <div className="hidden min-[912px]:flex items-center h-6 rounded-md bg-white/5 p-0.5 gap-px">
              {tabs.map((tab, index) => (
                <button
                  key={tab}
                  type="button"
                  className={`h-full px-2 text-[10px] font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === index
                      ? "bg-white/10 text-white/80"
                      : "text-white/30 hover:text-white/50"
                  }`}
                  onClick={() => handleTabChange(index)}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}

          {/* Desktop sort */}
          <Dropdown>
            <Dropdown.Trigger
              aria-label="sort"
              className="max-w-48 min-w-7 h-7 w-fit px-1.5 bg-transparent rounded-lg flex items-center gap-1 text-white/35 hover:text-white/60 transition-colors cursor-pointer"
            >
              <SelectedIcon size={12} />
              <p className="text-[11px] font-medium whitespace-nowrap">
                {selectedSortOptionLabel}
              </p>
            </Dropdown.Trigger>
            <Dropdown.Popover
              className="min-w-[175px] rounded-lg border border-white/6 bg-overlay p-1"
              placement="bottom start"
            >
              <Dropdown.Menu
                aria-label="Sort options"
                selectedKeys={[sortBy.id]}
                selectionMode="single"
              >
                {sortOptions.map((option) => {
                  const ItemIcon = option.icon ?? SortAscendingIcon;
                  const label = t(option.labelKey);
                  return (
                    <Dropdown.Item
                      key={option.id}
                      aria-label={label}
                      className="rounded-md px-2 py-1.5 text-white/80 transition-colors hover:bg-white/5"
                      id={option.id}
                      textValue={label}
                      onPress={() => updateSortOption(option)}
                    >
                      <div className="flex items-center justify-start gap-2">
                        <ItemIcon size={13} className="text-white/40" />
                        <p className="text-xs font-medium text-white/80">
                          {label}
                        </p>
                      </div>
                    </Dropdown.Item>
                  );
                })}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>

          {/* Desktop item visibility */}
          <Tooltip delay={400}>
            <button
              type="button"
              aria-label="item visibility settings"
              className="hidden min-[912px]:flex h-7 w-7 items-center justify-center rounded-lg text-white/20 hover:text-white/50 transition-colors cursor-pointer"
              onClick={() => setVisibilityOpen(true)}
            >
              <GearIcon size={13} strokeWidth={1.5} />
            </button>
            <Tooltip.Content>
              {t("PAGES.TRADE.FILTERS.FAVORITES.ITEM_VISIBILITY")}
            </Tooltip.Content>
          </Tooltip>

          {/* Desktop pin filters */}
          <Tooltip delay={400}>
            <button
              type="button"
              aria-label="pin filters"
              className={`hidden min-[912px]:flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${isPinned ? "text-accent" : "text-white/20 hover:text-white/50"}`}
              onClick={handleTogglePin}
            >
              <PushPinIcon
                className="h-3 w-3"
                weight={isPinned ? "fill" : "regular"}
              />
            </button>
            <Tooltip.Content>
              {t("PAGES.TRADE.SEARCH_CARD.PIN_FILTERS")}
            </Tooltip.Content>
          </Tooltip>

          {/* Desktop reset */}
          <Tooltip delay={400}>
            <button
              type="button"
              aria-label="reset"
              className="hidden min-[912px]:flex h-7 w-7 items-center justify-center rounded-lg text-white/20 hover:text-white/50 transition-colors cursor-pointer"
              onClick={handleReloadItems}
            >
              <ArrowsClockwiseIcon
                className={`h-3 w-3 transition-transform duration-700 ${isReloading ? "animate-spin" : ""}`}
              />
            </button>
            <Tooltip.Content>{t("COMMON.REFRESH")}</Tooltip.Content>
          </Tooltip>
        </motion.div>

        {/* Mobile right: individual action buttons */}
        <div className="min-[912px]:hidden flex items-center shrink-0">
          <button
            type="button"
            aria-label="item visibility settings"
            className="h-10 w-9 flex items-center justify-center text-white/20 active:text-white/50 transition-colors cursor-pointer"
            onClick={() => setVisibilityOpen(true)}
          >
            <GearIcon size={14} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            aria-label="pin filters"
            className={`h-10 w-9 flex items-center justify-center transition-colors cursor-pointer ${isPinned ? "text-accent" : "text-white/20 active:text-white/50"}`}
            onClick={handleTogglePin}
          >
            <PushPinIcon size={14} weight={isPinned ? "fill" : "regular"} />
          </button>
          <button
            type="button"
            aria-label="refresh"
            className="h-10 w-9 flex items-center justify-center text-white/20 active:text-white/50 transition-colors cursor-pointer"
            onClick={handleReloadItems}
          >
            <ArrowsClockwiseIcon
              size={14}
              className={isReloading ? "animate-spin" : ""}
            />
          </button>
          <button
            type="button"
            aria-label="filter"
            className="h-10 w-9 flex items-center justify-center text-white/20 active:text-white/50 transition-colors cursor-pointer"
            onClick={() => setFilterOpen(true)}
          >
            <FunnelIcon size={14} />
          </button>
          <button
            type="button"
            aria-label="search"
            className="h-10 w-9 flex items-center justify-center text-accent/50 active:text-accent transition-colors cursor-pointer"
            onClick={() => setSearchModalOpen(true)}
          >
            <MagnifyingGlassIcon size={14} />
          </button>
        </div>
      </div>

      {/* Mobile Search Modal */}
      <SearchModal
        isOpen={isSearchModalOpen}
        search={displayedSearchQuery}
        setSearch={handleSearchChange}
        onClose={() => setSearchModalOpen(false)}
        onOpenChange={setSearchModalOpen}
      />

      <SortModal
        isDrawerOpened={isOpenSort}
        selectedSortId={sortBy.id}
        sortOptions={sortOptions}
        onClose={() => setSortOpen(false)}
        onOpenChange={setSortOpen}
        onSortChange={updateSortOption}
      />

      <ItemVisibilityModal
        isOpen={isVisibilityOpen}
        onOpenChange={(isOpen) => setVisibilityOpen(isOpen)}
        isRight={!!isRight}
      />
    </>
  );
}

export default memo(SearchCard);
