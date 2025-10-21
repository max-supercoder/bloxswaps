import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  useDisclosure,
} from '@heroui/react';
import MobileFilter from '@web/src/components/trade/modals/MobileFilter';
import SortModal from '@web/src/components/trade/modals/SortModal';
import { InventoryViewMode, useSendInventorySync } from '@web/src/hooks/useSendInventorySync';
import { useInventoryStore } from '@web/src/stores/inventory';
import { SORT_OPTIONS, SortOption, useProductFiltersStore } from '@web/src/stores/productFilters';
import { motion } from 'framer-motion';
import {
  ArrowUpNarrowWideIcon,
  ChevronDown,
  EyeIcon,
  Filter,
  RefreshCcwIcon,
  Search,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ChangeEvent, memo, useCallback, useEffect, useMemo, useRef } from 'react';
import SearchModal from '../modals/SearchModal';
import ViewModal from '../modals/ViewModal';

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
    <Input
      className="!border-transparent !focus:border-transparent !focus:ring-0"
      classNames={{
        base: 'h-full w-full max-h-full bg-[#111827] rounded-l-md rounded-r-none justify-start items-center gap-2.5 flex overflow-visible',
        mainWrapper: 'h-full w-full',
        inputWrapper:
          'h-full w-full rounded-md p-0 data-[focus]:ring-1 data-[focus]:ring-[#ea384d]/50 ring-offset-2 ring-offset-[#111827]',
        input:
          'h-full text-[11px] placeholder:text-[11px] px-1 placeholder:leading-3 leading-3 !outline-none! border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white',
      }}
      endContent={
        searchText && (
          <Button isIconOnly onPress={() => handleSearchChange('')}>
            <X height={15} width={15} />
          </Button>
        )
      }
      placeholder={t('PAGES.TRADE.SEARCH_CARD.PLACEHOLDER')}
      startContent={
        <div className="h-7 w-7 ml-1 flex items-center justify-center">
          <Search height={15} width={15} />
        </div>
      }
      value={searchText}
      onChange={(e: ChangeEvent<HTMLInputElement>) => {
        handleSearchChange(e.target.value);
      }}
    />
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
  const { siteInventory, userInventory } = useInventoryStore();
  const t = useTranslations();
  const { isOpen: isOpenFilter, onOpen: onOpenFilter, onClose: onCloseFilter } = useDisclosure();
  const {
    isOpen: isOpenSort,
    onOpenChange: onOpenChangeSort,
    onOpen: onOpenSort,
    onClose: onCloseSort,
  } = useDisclosure();

  const {
    isOpen: isOpenView,
    onOpenChange: onOpenChangeView,
    onOpen: onOpenView,
    onClose: onCloseView,
  } = useDisclosure();

  // Search modal for mobile
  const {
    isOpen: isSearchModalOpen,
    onOpen: onOpenSearchModal,
    onClose: onCloseSearchModal,
  } = useDisclosure();

  useSendInventorySync({ activeTab: activeTab, siteInventory, userInventory });

  const handleTabChange = useCallback(
    (index: number) => {
      onTabChange(index);
    },
    [onTabChange]
  );

  // Get the current sort option from store
  const sortBy = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.sortBy : state.filters.send.sortBy
  );
  // Get the selected icon using PascalCase for JSX
  const SelectedIcon = sortBy.icon ?? ArrowUpNarrowWideIcon;

  // We don't need to subscribe to filters anymore since we use getState()
  const { setFilters } = useProductFiltersStore();
  const displayedSearchQuery = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.displayedSearchQuery : state.filters.send.displayedSearchQuery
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
    [isRight, setFilters]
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
    [isRight, setFilters]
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
    [isRight, setFilters]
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
    [updateStoreSearch, updateDisplayedSearchQuery]
  );

  // Clear search and reset
  const handleResetSide = useCallback(() => {
    updateStoreSearch('');
    updateDisplayedSearchQuery('');
    // default sort
    const defaultSort = SORT_OPTIONS.find((option) => option.id === 'price_high');
    if (defaultSort) {
      updateSortOption(defaultSort);
    }
  }, [updateStoreSearch, updateSortOption, updateDisplayedSearchQuery]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const selectedSortOptionLabel = useMemo(() => {
    const labelKey = SORT_OPTIONS.find((option) => option.id === sortBy.id)?.labelKey;
    return labelKey ? t(labelKey) : '';
  }, [sortBy.id, t]);

  return (
    <>
      <div className="lg:mt-2 w-full px-4 py-2 lg:p-2 lg:bg-dark rounded-md justify-between min-[912px]:justify-between items-center gap-1 flex h-14">
        {/* mobile sort button */}
        <div className="min-[912px]:hidden flex justify-center items-center gap-1 h-full">
          <Button
            aria-label="refresh"
            className="min-w-[37px] h-full p-0 rounded-md justify-center items-center flex"
            onPress={handleResetSide}
          >
            <RefreshCcwIcon className="h-4 w-4" />
          </Button>
          <Button
            aria-label="sort"
            className="max-w-[12rem] min-w-[36px] h-full w-[7rem] px-1 rounded-none flex justify-between items-center gap-2 flex-shrink-0"
            endContent={<ChevronDown className="block" size={15} />}
            startContent={<SelectedIcon size={15} />}
            onPress={onOpenSort}
          >
            <p className="block text-[11px] leading-3 ">{selectedSortOptionLabel}</p>
          </Button>
        </div>
        {/* Desktop Search - Hidden on Mobile */}
        <div className="hidden md:flex justify-start items-center h-full flex-1 w-full">
          <SearchInput handleSearchChange={handleSearchChange} searchText={displayedSearchQuery} />
        </div>

        <motion.div
          className="justify-end items-center flex gap-1 h-full"
          transition={{ duration: 0.3, ease: 'easeInOut' }}
        >
          <MobileFilter isDrawerOpened={isOpenFilter} isRight={isRight} onClose={onCloseFilter} />

          {!isRight && (
            <>
              <div className="min-[912px]:flex hidden justify-center items-center h-full">
                <Dropdown
                  shouldCloseOnScroll
                  classNames={{
                    base: 'min-[912px]:block', // change arrow background
                    content: 'p-1 rounded-lg bg-gray-900 w-full  min-w-[175px]',
                    trigger: 'hidden min-[912px]:flex justify-between items-center',
                  }}
                  shouldBlockScroll={false}
                >
                  <DropdownTrigger>
                    <Button className="max-w-[12rem] min-w-[36px] min-[1476px]:min-w-[140px] h-full w-fit p-2 bg-gray-900 rounded-none items-center gap-2">
                      <EyeIcon className="" size={15} />
                      <p>{tabs[activeTab]}</p>
                      <ChevronDown className="block" size={15} />
                    </Button>
                  </DropdownTrigger>
                  <DropdownMenu
                    disallowEmptySelection
                    aria-label="View options"
                    selectedKeys={[tabs[activeTab] ?? '']}
                    selectionMode="single"
                    variant="flat"
                  >
                    {tabs.map((tab, index) => (
                      <DropdownItem
                        key={tab}
                        aria-label={tab}
                        onPress={() => handleTabChange(index)}
                      >
                        <p className="text-white text-sm font-medium ">{tab}</p>
                      </DropdownItem>
                    ))}
                  </DropdownMenu>
                </Dropdown>
              </div>

              <Button
                className="h-full min-w-fit flex min-[912px]:hidden flex-shrink-0 px-1"
                onPress={onOpenView}
              >
                <EyeIcon size={15} />
                <p className="xs:block hidden">{tabs[activeTab]}</p>
                <ChevronDown className="xs:block hidden" size={15} />
              </Button>
            </>
          )}

          {/* non-mobile sort */}
          <Dropdown
            shouldCloseOnScroll
            classNames={{
              base: 'min-[912px]:block', // change arrow background
              content: 'p-1 rounded-lg bg-gray-900 w-full  min-w-[175px]',
              trigger: 'hidden min-[912px]:flex justify-between items-center',
            }}
            shouldBlockScroll={false}
          >
            <DropdownTrigger>
              <Button
                aria-label="sort"
                className="max-w-[12rem] min-w-[36px] min-[1476px]:min-w-[140px] h-full w-fit p-2 bg-gray-900 rounded-none items-center gap-2"
                endContent={
                  <ChevronDown className="min-[1476px]:block hidden" height={15} width={15} />
                }
                startContent={<SelectedIcon size={15} />}
              >
                <p className="min-[1476px]:block hidden text-[11px] leading-3 ">
                  {selectedSortOptionLabel}
                </p>
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Sort options"
              selectedKeys={[sortBy.id]}
              selectionMode="single"
              variant="flat"
            >
              {SORT_OPTIONS.map((option) => {
                // Get icon for item using PascalCase
                const ItemIcon = option.icon ?? ArrowUpNarrowWideIcon;
                const label = t(option.labelKey);
                return (
                  <DropdownItem
                    key={option.id}
                    aria-label={label}
                    onPress={() => updateSortOption(option)}
                  >
                    <div className="flex items-center justify-start gap-2">
                      {/* Render item icon using PascalCase */}
                      <ItemIcon size={15} />
                      <p className="text-white text-sm font-medium ">{label}</p>
                    </div>
                  </DropdownItem>
                );
              })}
            </DropdownMenu>
          </Dropdown>

          {/* desktop reset button  */}
          <Button
            isIconOnly
            aria-label="reset"
            className="min-[912px]:flex hidden bg-gray-900 rounded-l-none rounded-r-md"
            onPress={handleResetSide}
          >
            <RefreshCcwIcon className="h-4 w-4" />
          </Button>
        </motion.div>
        {/* Mobile Filter Button - Hidden on Desktop */}
        <div className="flex items-center gap-1">
          <Button
            isIconOnly
            aria-label="filter"
            className="md:hidden h-full items-center justify-start px-3 gap-2"
            onPress={onOpenFilter}
          >
            <Filter size={15} />
          </Button>

          {/* Mobile Search Button - Hidden on Desktop */}
          <Button
            isIconOnly
            aria-label="search"
            className="md:hidden h-full items-center justify-start px-3 gap-2"
            onPress={onOpenSearchModal}
          >
            <Search size={15} />
          </Button>
        </div>
      </div>

      {/* Mobile Search Modal */}
      <SearchModal
        isOpen={isSearchModalOpen}
        search={displayedSearchQuery}
        setSearch={handleSearchChange}
        onClose={onCloseSearchModal}
        onOpenChange={onOpenSearchModal}
      />

      <SortModal
        isDrawerOpened={isOpenSort}
        selectedSortId={sortBy.id}
        sortOptions={SORT_OPTIONS}
        onClose={onCloseSort}
        onOpenChange={onOpenChangeSort}
        onSortChange={updateSortOption}
      />
      <ViewModal
        isOpen={isOpenView}
        views={tabs}
        onClose={onCloseView}
        onOpenChange={onOpenChangeView}
        onViewChange={handleTabChange}
      />
    </>
  );
}

export default memo(SearchCard);
