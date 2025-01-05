import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownTrigger,
  Input,
  useDisclosure,
} from '@nextui-org/react';
import FilterIcon from '@web/src/components/icons/svgs/filter.svg';
import MobileFilter from '@web/src/components/trade/modals/MobileFilter';
import SortModal from '@web/src/components/trade/modals/SortModal';
import ToggleBar from '@web/src/components/trade/ToggleBar';
import { ArrowUpNarrowWideIcon, ChevronDown, RefreshCcwIcon, Search } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

interface Props {
  isRight: boolean | undefined;
  tabs: string[];
  activeTab: number;
  onTabChange: (tab: number) => void;
}

export default function SearchCard({ isRight, tabs, activeTab, onTabChange }: Props) {
  const [inputValue, setInputValue] = useState('');
  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isOpen2,
    onOpenChange: onOpenChange2,
    onOpen: onOpen2,
    onClose: onClose2,
  } = useDisclosure();

  return (
    <>
      <div className="mt-2 w-full h-full px-4 py-2 bg-dark rounded-md justify-center items-center gap-1 flex">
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
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
          }}
        />

        <div className="justify-center items-center flex gap-1 h-full">
          <Button
            aria-label="filter"
            className="block min-[912px]:hidden max-w-[12rem] min-w-[36px] h-full w-fit p-2 bg-gray-900 rounded-none min-h-[40px]"
            endContent={<ChevronDown className="min-[912px]:block hidden h-4 w-4" />}
            startContent={
              <Image
                alt="filter-icon"
                className="h-[15px] w-[15px] object-cover m-auto"
                src={FilterIcon}
              />
            }
            onClick={() => onOpen()}
          />
          <MobileFilter isDrawerOpened={isOpen} onClose={onClose} onOpen={onOpen} />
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
                className="max-w-[12rem] min-w-[36px] min-h-[36px] min-[912px]:min-h-[40px] min-[1476px]:min-w-[170px] h-full w-fit p-2 bg-gray-900 rounded-none"
                endContent={
                  <ChevronDown className="min-[1476px]:block hidden" height={15} width={15} />
                }
                startContent={<ArrowUpNarrowWideIcon height={15} width={15} />}
              >
                <p className="min-[1476px]:block hidden text-[11px] leading-3 font-rubik">
                  Price: Highest First
                </p>
              </Button>
            </DropdownTrigger>
            <DropdownMenu
              disallowEmptySelection
              aria-label="Single selection example"
              selectionMode="single"
              variant="flat"
            >
              <DropdownItem
                key="highest"
                onPress={() => {
                  //todo
                }}
              >
                <div className="flex items-center justify-center gap-2">
                  <ArrowUpNarrowWideIcon height={15} width={15} />
                  <p className="text-white text-sm font-medium font-rubik">Price: Highest First</p>
                </div>
              </DropdownItem>
              <DropdownItem
                key="lowest"
                onPress={() => {
                  //todo
                }}
              >
                <div className="flex items-center justify-center gap-2">
                  <ArrowUpNarrowWideIcon height={15} width={15} />
                  <p className="text-white text-sm font-medium font-rubik">Price: Lowest First</p>
                </div>
              </DropdownItem>
              <DropdownItem
                key="error"
                onPress={() => {
                  //todo
                }}
              >
                <div className="flex items-center justify-center gap-2">
                  <ArrowUpNarrowWideIcon height={15} width={15} />
                  <p className="text-white text-sm font-medium font-rubik">Price: Highest First</p>
                </div>
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
          {/* mobile sort button */}
          <Button
            aria-label="sort"
            className="block min-[912px]:hidden max-w-[12rem] min-w-[36px] min-[1476px]:min-w-[170px] h-full w-fit p-2 bg-gray-900 rounded-none min-h-[40px]"
            endContent={
              <ChevronDown className="min-[1476px]:block hidden" height={15} width={15} />
            }
            startContent={<ArrowUpNarrowWideIcon className="h-4 w-4" />}
            onClick={onOpen2}
          >
            <p className="min-[1476px]:block hidden text-[11px] leading-3 font-rubik">
              Price: Highest First
            </p>
          </Button>
          <Button
            aria-label="refresh"
            className="min-w-[37px] h-full min-h-[40px] p-0 bg-gray-900 rounded-r-md rounded-l-none justify-center items-center flex"
          >
            <RefreshCcwIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <SortModal isDrawerOpened={isOpen2} onClose={onClose2} onOpenChange={onOpenChange2} />
    </>
  );
}
