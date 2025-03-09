import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  useDisclosure,
} from '@heroui/react';
import FilterIcon from '@web/src/components/icons/svgs/filter.svg';
import MobileFilter from '@web/src/components/trade/modals/MobileFilter';
import SortModal from '@web/src/components/trade/modals/SortModal';
import ToggleBar from '@web/src/components/trade/ToggleBar';
import { SORT_OPTIONS, SortOption, useProductsStore } from '@web/src/stores/products';
import { ArrowUpNarrowWideIcon, ChevronDown, RefreshCcwIcon, Search } from 'lucide-react';
import Image from 'next/image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface Props {
  isRight: boolean | undefined;
  tabs: string[];
  activeTab: number;
  onTabChange: (tab: number) => void;
}

function SearchCard({ isRight, tabs, activeTab, onTabChange }: Props) {
  // Local state for input value - completely decoupled from store initially
  const [searchText, setSearchText] = useState('');
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isOpen2,
    onOpenChange: onOpenChange2,
    onOpen: onOpen2,
    onClose: onClose2,
  } = useDisclosure();

  // Get the current sort option from store
  const sortBy = useMemo(() => {
    const filters = useProductsStore.getState().filters;
    return isRight ? filters.receive.sortBy : filters.send.sortBy;
  }, [isRight]);

  // We don't need to subscribe to filters anymore since we use getState()
  const { setFilters } = useProductsStore();

  // Only update the specific side's filter to prevent both sides from re-rendering
  const updateStoreSearch = useCallback(
    (value: string) => {
      if (isRight) {
        // Get the current filters
        const currentFilters = useProductsStore.getState().filters;
        // Update only the receive side
        useProductsStore.setState({
          filters: {
            ...currentFilters,
            receive: {
              ...currentFilters.receive,
              searchQuery: value,
            },
          },
        });
      } else {
        // Get the current filters
        const currentFilters = useProductsStore.getState().filters;
        // Update only the send side
        useProductsStore.setState({
          filters: {
            ...currentFilters,
            send: {
              ...currentFilters.send,
              searchQuery: value,
            },
          },
        });
      }
    },
    [isRight]
  );

  // Update sort option
  const updateSortOption = useCallback(
    (option: SortOption) => {
      if (isRight) {
        // Get the current filters
        const currentFilters = useProductsStore.getState().filters;
        // Update only the receive side
        useProductsStore.setState({
          filters: {
            ...currentFilters,
            receive: {
              ...currentFilters.receive,
              sortBy: option,
            },
          },
        });
      } else {
        // Get the current filters
        const currentFilters = useProductsStore.getState().filters;
        // Update only the send side
        useProductsStore.setState({
          filters: {
            ...currentFilters,
            send: {
              ...currentFilters.send,
              sortBy: option,
            },
          },
        });
      }
    },
    [isRight]
  );

  // Handle input change with debounce
  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchText(value);

      // Clear any existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Set new timer
      debounceTimerRef.current = setTimeout(() => {
        updateStoreSearch(value);
      }, 300);
    },
    [updateStoreSearch]
  );

  // Clear search and reset
  const handleClearSearch = useCallback(() => {
    setSearchText('');
    updateStoreSearch('');
  }, [updateStoreSearch]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return (
    <>
      <div className="lg:mt-2 w-full px-4 py-2 lg:p-2 lg:bg-dark rounded-md justify-center items-center gap-1 flex h-14">
        <Input
          className="!border-transparent !focus:border-transparent !focus:ring-0"
          classNames={{
            base: 'h-full w-full max-h-full bg-[#111827] rounded-l-md rounded-r-none justify-start items-center gap-2.5 flex overflow-hidden',
            mainWrapper: 'h-full w-full',
            inputWrapper: 'h-full w-full rounded-md p-0',
            input:
              'h-full text-[11px] placeholder:text-[11px] px-1 placeholder:leading-3 leading-3 !outline-none! border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white',
          }}
          placeholder="Search for your items..."
          startContent={
            <div className="h-7 w-7 ml-1 flex items-center justify-center">
              <Search height={15} width={15} />
            </div>
          }
          value={searchText}
          onChange={(e) => handleSearchChange(e.target.value)}
        />

        <div className="justify-center items-center flex gap-1 h-full">
          <Button
            aria-label="filter"
            className="block min-[912px]:hidden max-w-[12rem] min-w-[36px] h-full w-fit p-2 bg-gray-900 rounded-none"
            endContent={<ChevronDown className="min-[912px]:block hidden h-4 w-4" />}
            startContent={
              <Image
                alt="filter-icon"
                className="h-[15px] w-[15px] object-cover m-auto"
                src={FilterIcon}
              />
            }
            onPress={onOpen}
          />
          <MobileFilter
            isDrawerOpened={isOpen}
            isRight={isRight}
            onClose={onClose}
            onOpen={onOpen}
          />
          {!isRight && (
            <div className="w-full h-full hidden min-[1216px]:flex">
              <ToggleBar activeTab={activeTab} tabs={tabs} onTabChange={onTabChange} />
            </div>
          )}
          {/* non-mobile sort */}
          <Dropdown
            classNames={{
              base: 'hidden min-[912px]:block before:bg-gray-900 ', // change arrow background
              content:
                'p-1 border border-[hsl(240,5%,26%)] rounded-lg bg-gray-900 w-full  min-w-[150px]',
            }}
          >
            <DropdownTrigger className="hidden min-[912px]:flex">
              <Button
                aria-label="sort"
                className="max-w-[12rem] min-w-[36px] min-[1476px]:min-w-[170px] h-full w-fit p-2 bg-gray-900 rounded-none"
                endContent={
                  <ChevronDown className="min-[1476px]:block hidden" height={15} width={15} />
                }
                startContent={<ArrowUpNarrowWideIcon height={15} width={15} />}
              >
                <p className="min-[1476px]:block hidden text-[11px] leading-3 ">{sortBy.label}</p>
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Sort options"
              selectedKeys={[sortBy.id]}
              selectionMode="single"
              variant="flat"
            >
              {SORT_OPTIONS.map((option) => (
                <DropdownItem key={option.id} onPress={() => updateSortOption(option)}>
                  <div className="flex items-center justify-center gap-2">
                    <ArrowUpNarrowWideIcon height={15} width={15} />
                    <p className="text-white text-sm font-medium ">{option.label}</p>
                  </div>
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>
          {/* mobile sort button */}
          <Button
            aria-label="sort"
            className="block min-[912px]:hidden max-w-[12rem] min-w-[36px] min-[1476px]:min-w-[170px] h-full w-fit p-2 bg-gray-900 rounded-none"
            endContent={
              <ChevronDown className="min-[1476px]:block hidden" height={15} width={15} />
            }
            startContent={<ArrowUpNarrowWideIcon className="h-4 w-4" />}
            onPress={onOpen2}
          >
            <p className="min-[1476px]:block hidden text-[11px] leading-3 ">{sortBy.label}</p>
          </Button>
          <Button
            aria-label="refresh"
            className="min-w-[37px] h-full p-0 bg-gray-900 rounded-r-md rounded-l-none justify-center items-center flex"
            onPress={handleClearSearch}
          >
            <RefreshCcwIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <SortModal
        isDrawerOpened={isOpen2}
        isRight={isRight}
        selectedSortId={sortBy.id}
        sortOptions={SORT_OPTIONS}
        onClose={onClose2}
        onOpenChange={onOpenChange2}
        onSortChange={updateSortOption}
      />
    </>
  );
}

// Prevent unnecessary re-renders by memoizing the component
export default memo(SearchCard);
