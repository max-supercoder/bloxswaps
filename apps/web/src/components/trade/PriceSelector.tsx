import { Accordion, AccordionItem, cn, Divider, Input, Slider } from '@heroui/react';
import Coin from '@web/src/components/icons/svgs/coin.svg';
import { useProductsStore } from '@web/src/stores/products';
import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import AnimatedImage from '../common/AnimatedImage';

interface PriceSelectorProps {
  highestPrice: number;
  isRight?: boolean;
}

export default function PriceSelector({ highestPrice, isRight = false }: PriceSelectorProps) {
  // Local state with default values - start with full range to show all items
  const [value, setValue] = useState<number[]>([0, highestPrice]);

  // Reference to track if we're updating from user interaction or from initialization
  const isUpdatingRef = useRef(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Only get the store method, don't subscribe to changes
  const setFilters = useProductsStore((state) => state.setFilters);

  // Get current filters without subscribing to changes
  const getFilters = useCallback(() => {
    const storeState = useProductsStore.getState();
    return isRight ? storeState.filters.receive : storeState.filters.send;
  }, [isRight]);

  // Initialize the component
  useEffect(() => {
    // Skip initialization if we're in the middle of a user update
    if (isUpdatingRef.current) return;

    // Get current filter state
    const currentFilter = getFilters();

    // Only initialize if not already set
    if (currentFilter.price.min === 0 && currentFilter.price.max === 0) {
      // Start with full range to show all items
      setValue([0, highestPrice]);
      updateStore([0, highestPrice]);
    } else {
      // Use the stored values
      const min = currentFilter.price.min;
      const max = currentFilter.price.max === 0 ? highestPrice : currentFilter.price.max;
      setValue([min, max]);
    }
  }, [highestPrice, getFilters]);

  // Update the store in a way that doesn't trigger circular updates
  const updateStore = useCallback(
    (newValue: number[]) => {
      const currentFilters = useProductsStore.getState().filters;

      // Create a new filters object to prevent circular updates
      const newFilters = { ...currentFilters };

      // Ensure values are numbers
      const min = newValue[0] ?? 0;
      const max = newValue[1] ?? highestPrice;

      if (isRight) {
        newFilters.receive = {
          ...newFilters.receive,
          price: { min, max },
        };
      } else {
        newFilters.send = {
          ...newFilters.send,
          price: { min, max },
        };
      }

      // Update the store
      setFilters(newFilters);
    },
    [isRight, setFilters, highestPrice]
  );

  // Handle slider changes with debounce
  const handleChange = useCallback(
    (newValue: number | number[]) => {
      if (!Array.isArray(newValue)) return;

      // Mark that we're updating from user interaction
      isUpdatingRef.current = true;

      // Update the local state immediately for responsive UI
      setValue(newValue);

      // Clear any existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Set a new timer for the store update
      debounceTimerRef.current = setTimeout(() => {
        updateStore(newValue);
        isUpdatingRef.current = false;
      }, 100); // Reduced debounce time for better responsiveness
    },
    [updateStore]
  );

  // Handle input changes
  const handleInputChange = useCallback(
    (type: 'min' | 'max') => (event: ChangeEvent<HTMLInputElement>) => {
      // Mark that we're updating from user interaction
      isUpdatingRef.current = true;

      const newValue = isNaN(parseFloat(event.target.value)) ? 0 : parseFloat(event.target.value);
      // Ensure the values are numbers
      const min = type === 'min' ? newValue : (value[0] ?? 0);
      const max = type === 'max' ? newValue : (value[1] ?? highestPrice);
      const updatedValue = [min, max];

      // Update the local state immediately
      setValue(updatedValue);

      // Clear any existing timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      // Debounce the store update
      debounceTimerRef.current = setTimeout(() => {
        updateStore(updatedValue);
        isUpdatingRef.current = false;
      }, 300);
    },
    [value, updateStore, highestPrice]
  );

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Update state when highestPrice changes
  useEffect(() => {
    // Only update if the max value is significantly different
    if (Math.abs((value[1] ?? 0) - highestPrice) > 10) {
      setValue([value[0] ?? 0, highestPrice]);

      // Also update the filter in the store
      const currentFilters = useProductsStore.getState().filters;
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = {
          ...newFilters.receive,
          price: { min: value[0] ?? 0, max: highestPrice },
        };
      } else {
        newFilters.send = {
          ...newFilters.send,
          price: { min: value[0] ?? 0, max: highestPrice },
        };
      }

      setFilters(newFilters);
    }
  }, [highestPrice, value, isRight, setFilters]);

  return (
    <Accordion className="!px-0 bg-transparent" defaultExpandedKeys={['1']}>
      <AccordionItem
        key="1"
        aria-label="Price"
        className="mt-5 rounded-lg !shadow-none"
        classNames={{
          heading: 'font-semibold text-xs leading-4',
          trigger: '!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none',
          indicator: 'data-[open=true]:-rotate-90 transition',
          content: 'py-0 text-foreground-foreground text-left flex flex-col gap-2.5',
          title: 'text-white text-[14px] font-semibold ',
          base: 'py-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md px-4',
        }}
        title="Price:"
      >
        <div className="mt-2.5 flex gap-2 items-center w-full justify-between max-w-full">
          <Input
            classNames={{
              base: 'bg-custom-gray rounded-md border border-grey text-white/80  h-7 shadow-md',
              input:
                '!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.25rem] text-sm',
              innerWrapper: 'h-full',
              inputWrapper: 'h-full min-h-7 pl-2 pr-0',
            }}
            id="min-input"
            max={highestPrice}
            min={0}
            placeholder="0"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage alt="coin" height={20} src={Coin} width={20} />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[0] ?? 0).toString()}
            onChange={handleInputChange('min')}
          />
          <Divider className="bg-white w-full max-w-2 h-[2px]" />
          <Input
            classNames={{
              base: 'bg-gray-900/40 rounded-md border border-slate-700 text-white/80  h-7 shadow-md',
              input:
                '!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.25rem] text-sm',
              innerWrapper: 'h-full',
              inputWrapper:
                'h-full rounded-md min-h-7 pl-2 pr-0 w-full border-1 border-[#FFFFFF05] shadow-input bg-[#191D2973]',
            }}
            id="max-input"
            max={highestPrice}
            min={0}
            placeholder="0"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage alt="coin" height={20} src={Coin} width={20} />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[1] ?? 0).toString()}
            onChange={handleInputChange('max')}
          />
        </div>

        <Slider
          className="w-full transition-all"
          classNames={{
            trackWrapper: 'w-full p-0',
            track: 'w-full px-0 bg-deep-blue/60 h-[6px] bg-[#323951] rounded-md border-x-0',
            filler: 'w-full bg-[#ea384d] transition-transform',
          }}
          isDisabled={highestPrice === 0}
          maxValue={highestPrice}
          minValue={0}
          renderThumb={({ index, ...props }) => (
            <div
              {...props}
              className="group relative p-1 top-1/2 bg-[#191D29] border-[#323951] shadow-xl rounded-full cursor-grab data-[dragging=true]:cursor-grabbing"
            >
              <div className="absolute inset-0 rounded-full bg-[#EA384D]/20 blur-lg transition-opacity" />
              <div className="absolute -inset-1 rounded-full bg-[#EA384D]/10 blur-lg" />
              <div className="absolute -inset-0.5 rounded-full bg-[#191D29]" />
              <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-[#EA384D] to-[#952f3b] opacity-15" />
              <span
                className={cn(
                  'transition-transform shadow-xl rounded-full w-2 h-2 block group-data-[dragging=true]:scale-[1.8] relative z-10 opacity-50',
                  index === 0
                    ? 'bg-gradient-to-br from-[#EA384D] to-[#952f3b] shadow-[0_0_25px_rgba(234,56,77,0.2)]'
                    : 'bg-gradient-to-br from-[#952f3b] to-[#EA384D] shadow-[0_0_25px_rgba(234,56,77,0.2)]'
                )}
              />
            </div>
          )}
          showTooltip={true}
          step={1}
          tooltipValueFormatOptions={{ style: 'currency', currency: 'USD' }}
          value={value}
          onChange={handleChange}
        />
      </AccordionItem>
    </Accordion>
  );
}
