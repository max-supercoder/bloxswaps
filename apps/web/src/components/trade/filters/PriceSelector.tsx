import { Accordion, AccordionItem, cn, Divider, Input, Slider } from "@heroui/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";
import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import AnimatedImage from "../../ui/common/AnimatedImage";

interface PriceSelectorProps {
  highestPrice: number;
  lowestPrice: number;
  isRight?: boolean;
}

export default function PriceSelector({
  highestPrice,
  lowestPrice,
  isRight = false,
}: PriceSelectorProps) {
  const t = useTranslations();
  // Local state for UI control, initialized simply
  const [value, setValue] = useState<number[]>([lowestPrice, highestPrice]);

  // Ref for debounce timer
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Store access: select the specific filter price object and the setter
  const setFilters = useCallback(
    useProductFiltersStore((state) => state.setFilters),
    [],
  );
  const storePriceFilter = useProductFiltersStore(
    useCallback(
      (state) => (isRight ? state.filters.receive.price : state.filters.send.price),
      [isRight],
    ),
  );

  // --- State Synchronization Effects ---

  // Effect 1: Initialize local state FROM store ONCE on mount/side change
  useEffect(() => {
    const initialMin = Math.min(storePriceFilter.min ?? lowestPrice, lowestPrice);
    // Clamp initial max against the highestPrice prop passed during initialization
    const initialMax = Math.min(storePriceFilter.max ?? highestPrice, highestPrice);
    // Ensure min <= max
    const clampedInitialMin = Math.min(initialMin, initialMax - 1);
    // Ensure value is not negative
    const finalInitialMin = Math.max(1, clampedInitialMin);
    const finalInitialMax = Math.max(1, initialMax);

    setValue([finalInitialMin, finalInitialMax]);
  }, []); // Run only when the side changes

    // Effect 2: Sync local state FROM store changes (e.g., after resetFilters) OR when highestPrice changes
  useEffect(() => {
    const storeMin = storePriceFilter.min ?? 1;
    // Clamp store max against the current highestPrice prop
    const storeMax = Math.min(storePriceFilter.max ?? highestPrice, highestPrice);
    // Ensure min <= max and >= 0
    const clampedStoreMin = Math.max(1, Math.min(storeMin, storeMax));
    const clampedStoreMax = Math.max(1, storeMax); // Ensure max is not negative

    // Update local state ONLY if it differs from the (clamped) store state
    // Prevents loops and unnecessary re-renders
    if (value[0] !== clampedStoreMin || value[1] !== clampedStoreMax) {
      setValue([clampedStoreMin, clampedStoreMax]);
    }
    // Intentionally not depending on `value` here, as this effect syncs FROM store/props TO local state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storePriceFilter, highestPrice]);

  // Debounced function to update the Zustand store
  const updateStore = useCallback(
    (newValue: number[]) => {
      // Ensure values are numbers and properly ordered/clamped before sending
      const min = Math.max(1, newValue[0] ?? lowestPrice);
      const max = Math.max(1, newValue[1] ?? highestPrice);
      const clampedMin = Math.max(min, lowestPrice);
      const clampedMax = Math.min(Math.max(min, max), highestPrice); // Ensure max <= highestPrice

      const currentFilters = useProductFiltersStore.getState().filters;
      const targetFilter = isRight ? currentFilters.receive : currentFilters.send;

      // Update store only if values actually changed
      console.log({
        currentMin: targetFilter.price.min,
        currentMax: targetFilter.price.max,
        clampedMin,
        clampedMax,
      });
      if (targetFilter.price.min !== clampedMin || targetFilter.price.max !== clampedMax) {
        const newFilters = { ...currentFilters };
        if (isRight) {
          newFilters.receive = {
            ...newFilters.receive,
            price: { min: clampedMin, max: clampedMax },
          };
        } else {
          newFilters.send = { ...newFilters.send, price: { min: clampedMin, max: clampedMax } };
        }
        setFilters(newFilters);
      }
    },
    [isRight, highestPrice],
  );

  // --- User Input Handlers ---

  // Handle slider changes -> Update local state immediately, debounce store update
  const handleChange = useCallback(
    (sliderValue: number | number[]) => {
      if (!Array.isArray(sliderValue)) return;

      // Clamp incoming slider values, providing defaults
      const newMin = Math.max(1, sliderValue[0] ?? lowestPrice, lowestPrice);
      const newMax = Math.min(sliderValue[1] ?? highestPrice, highestPrice);
      // Ensure min <= max
      const finalValue = [Math.min(newMin, newMax-1), newMax];

      setValue(finalValue);

      // Debounce store update
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        updateStore(finalValue);
      }, 150); // Debounce for slider
    },
    [updateStore, highestPrice], // Depend on highestPrice for clamping
  );

  // Handle input changes -> Update local state immediately, debounce store update
  const handleInputChange = useCallback(
    (type: "min" | "max") => (event: ChangeEvent<HTMLInputElement>) => {
      const inputVal = Number.isNaN(parseFloat(event.target.value))
        ? 1
        : parseFloat(event.target.value);

      console.log(event.target.value);
      // Use current LOCAL state for comparison/clamping, providing defaults
      const currentMin = value[0] ?? lowestPrice;
      const currentMax = value[1] ?? highestPrice;

      let newMin = currentMin;
      let newMax = currentMax;

      if (type === "min") {
        // Clamp new min: >= lowestPrice, <= currentMax, <= highestPrice
        newMin = Math.max(lowestPrice, Math.min(inputVal, currentMax, highestPrice));
      } else {
        // type === 'max'
        // Clamp new max: >= currentMin, <= highestPrice
        newMax = Math.min(highestPrice, Math.max(inputVal, currentMin));
      }

      // Ensure the updatedValue array contains numbers
      const updatedValue: number[] = [newMin, newMax];
      setValue(updatedValue);

      // Debounce store update
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        // Pass the guaranteed number array
        updateStore(updatedValue);
      }, 300); // Longer debounce for inputs
    },
    [value, updateStore, highestPrice],
  );

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  console.log("PriceSelector Render:", {
    highestPrice,
    lowestPrice,
    value,
  });

  // --- Render ---
  return (
    <Accordion className="!px-0 bg-transparent" defaultExpandedKeys={["1"]}>
      <AccordionItem
        key="1"
        aria-label="Price"
        className="mt-5 rounded-lg !shadow-none"
        classNames={{
          heading: "font-semibold text-xs leading-4",
          trigger: "!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none",
          indicator: "data-[open=true]:-rotate-90 transition",
          content: "py-0 text-foreground-foreground text-left flex flex-col gap-2.5",
          title: "text-white text-[14px] font-semibold ",
          base: "py-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md px-4",
        }}
        title={t("PAGES.TRADE.FILTERS.PRICE_SELECTOR.TITLE")}
      >
        <div className="mt-2.5 flex gap-2 items-center w-full justify-between max-w-full">
          <Input
            classNames={{
              base: "bg-custom-gray rounded-md border border-grey text-white/80  h-7 shadow-md",
              input:
                "!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.25rem] text-sm",
              innerWrapper: "h-full",
              inputWrapper: "h-full min-h-7 pl-2 pr-0",
            }}
            id="min-input"
            max={highestPrice}
            min={lowestPrice}
            placeholder="1"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage alt="coin" height={20} src="/images/coin.png" width={20} />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[0] ?? 1).toString()}
            onChange={handleInputChange("min")}
          />
          <Divider className="bg-white w-full max-w-2 h-[2px]" />
          <Input
            classNames={{
              base: "bg-gray-900/40 rounded-md border border-slate-700 text-white/80  h-7 shadow-md",
              input:
                "!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.25rem] text-sm",
              innerWrapper: "h-full",
              inputWrapper:
                "h-full rounded-md min-h-7 pl-2 pr-0 w-full border-1 border-[#FFFFFF05] shadow-input bg-[#191D2973]",
            }}
            id="max-input"
            max={highestPrice}
            min={lowestPrice}
            placeholder="1"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage alt="coin" height={20} src="/images/coin.png" width={20} />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[1] ?? 1).toString()}
            onChange={handleInputChange("max")}
          />
        </div>

        <Slider
          className="w-full transition-all"
          classNames={{
            trackWrapper: "w-full p-0",
            track: "w-full px-0 bg-deep-blue/60 h-[6px] bg-[#323951] rounded-md border-x-0",
            filler: "w-full bg-[#ea384d] transition-transform",
          }}
          isDisabled={highestPrice === 0}
          maxValue={highestPrice}
          minValue={lowestPrice}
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
                  "transition-transform shadow-xl rounded-full w-2 h-2 block group-data-[dragging=true]:scale-[1.8] relative z-10 opacity-50",
                  index === 0
                    ? "bg-gradient-to-br from-[#EA384D] to-[#952f3b] shadow-[0_0_25px_rgba(234,56,77,0.2)]"
                    : "bg-gradient-to-br from-[#952f3b] to-[#EA384D] shadow-[0_0_25px_rgba(234,56,77,0.2)]",
                )}
              />
            </div>
          )}
          showTooltip={false}
          step={1}
          value={value}
          onChange={handleChange}
        />
      </AccordionItem>
    </Accordion>
  );
}
