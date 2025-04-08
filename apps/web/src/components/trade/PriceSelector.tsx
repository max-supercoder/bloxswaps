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
  // Local state - Initialize with incoming highestPrice
  const [value, setValue] = useState<number[]>([0, highestPrice]);

  // Ref for debounce timer
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Store access
  const setFilters = useProductsStore((state) => state.setFilters);
  const getFilters = useCallback(() => {
    const storeState = useProductsStore.getState();
    return isRight ? storeState.filters.receive : storeState.filters.send;
  }, [isRight]);

  // Define updateStore BEFORE the useEffect that uses it
  const updateStore = useCallback(
    (newValue: number[]) => {
      // Ensure values are numbers
      const min = newValue[0] ?? 0;
      const maxVal = newValue[1] ?? highestPrice;

      // Clamp max to the current highestPrice before sending to store
      const max = Math.min(maxVal, highestPrice);

      const currentFilters = useProductsStore.getState().filters;
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = { ...newFilters.receive, price: { min, max } };
      } else {
        newFilters.send = { ...newFilters.send, price: { min, max } };
      }
      setFilters(newFilters);
    },
    [isRight, setFilters, highestPrice] // highestPrice needed for clamping
  );

  // Initialize/Sync with store filters ONCE on mount or when side/highestPrice changes
  useEffect(() => {
    const currentFilter = getFilters();
    const initialMin = currentFilter.price.min ?? 0;
    // Use stored max if available and valid, otherwise use highestPrice
    const initialMax =
      currentFilter.price.max > 0 && currentFilter.price.max <= highestPrice
        ? currentFilter.price.max
        : highestPrice;

    // Set state, ensuring min is not greater than max
    setValue([Math.min(initialMin, initialMax), initialMax]);

    // No store update needed here, just setting initial UI state
  }, [isRight, highestPrice, getFilters]); // Depend on highestPrice too

  // Effect to adjust selected max if highestPrice decreases below it
  useEffect(() => {
    const currentMax = value[1] ?? highestPrice; // Use fallback for safety
    if (currentMax > highestPrice) {
      const currentMin = value[0] ?? 0; // Use fallback
      // Clamp max to highestPrice, ensure min <= max
      const newMaxValue = highestPrice;
      const newMinValue = Math.min(currentMin, newMaxValue);
      const newValue = [newMinValue, newMaxValue];

      setValue(newValue);
      // Update store immediately if max needs clamping
      updateStore(newValue);
    }
    // We only care about highestPrice changes here
  }, [highestPrice, value, updateStore]); // Keep `value` dependency here to react to external changes correctly

  // Handle slider changes
  const handleChange = useCallback(
    (newValue: number | number[]) => {
      if (!Array.isArray(newValue)) return;
      setValue(newValue);

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        updateStore(newValue);
      }, 150); // Slightly longer debounce for slider
    },
    [updateStore] // updateStore dependency is enough
  );

  // Handle input changes
  const handleInputChange = useCallback(
    (type: 'min' | 'max') => (event: ChangeEvent<HTMLInputElement>) => {
      const inputVal = isNaN(parseFloat(event.target.value)) ? 0 : parseFloat(event.target.value);
      const currentMin = value[0] ?? 0;
      const currentMax = value[1] ?? highestPrice;

      let newMin = currentMin;
      let newMax = currentMax;

      if (type === 'min') {
        // Set new min, ensuring it's not > current max or > highestPrice
        newMin = Math.min(inputVal, currentMax, highestPrice);
        // Ensure min is not negative
        newMin = Math.max(0, newMin);
      } else {
        // type === 'max'
        // Set new max, ensuring it's not < current min and not > highestPrice
        newMax = Math.max(inputVal, currentMin);
        newMax = Math.min(newMax, highestPrice);
      }

      const updatedValue = [newMin, newMax];
      setValue(updatedValue);

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        updateStore(updatedValue);
      }, 300);
    },
    [value, updateStore, highestPrice] // Need highestPrice for clamping
  );

  // Clean up debounce timer
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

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
          tooltipProps={{
            shouldCloseOnInteractOutside: (element) => {
              console.log(element);
              return true;
            },
            showArrow: true,
          }}
          tooltipValueFormatOptions={{ style: 'currency', currency: 'USD' }}
          value={value}
          onChange={handleChange}
        />
      </AccordionItem>
    </Accordion>
  );
}
