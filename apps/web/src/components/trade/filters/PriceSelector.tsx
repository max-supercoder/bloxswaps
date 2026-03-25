import {
  Accordion,
  AccordionItem,
  cn,
  Divider,
  Input,
  Slider,
} from "@heroui/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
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
  // Track whether the user is actively dragging/interacting to prevent external resets
  const isInteractingRef = useRef(false);

  // Store access: select the specific filter price object and the setter
  const setFilters = useCallback(
    useProductFiltersStore((state) => state.setFilters),
    [],
  );
  const storePriceFilter = useProductFiltersStore(
    useCallback(
      (state) =>
        isRight ? state.filters.receive.price : state.filters.send.price,
      [isRight],
    ),
  );

  // --- State Synchronization ---

  // Sync local state FROM store changes (e.g., after resetFilters).
  // When bounds change (items update), clamp existing values instead of resetting.
  // Never runs `value` as a dependency to avoid feedback loops during slider drag.
  useEffect(() => {
    // Skip syncing while the user is actively dragging
    if (isInteractingRef.current) return;

    const storeMin = storePriceFilter.min ?? lowestPrice;
    const storeMax = storePriceFilter.max ?? highestPrice;

    // Clamp to current bounds
    const clampedMin = Math.max(lowestPrice, Math.min(storeMin, highestPrice));
    const clampedMax = Math.max(lowestPrice, Math.min(storeMax, highestPrice));
    // Ensure min <= max
    const finalMin = Math.min(clampedMin, clampedMax);
    const finalMax = Math.max(clampedMin, clampedMax);

    setValue((prev) => {
      if (prev[0] === finalMin && prev[1] === finalMax) return prev;
      return [finalMin, finalMax];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storePriceFilter.min, storePriceFilter.max, lowestPrice, highestPrice]);

  // Debounced function to update the Zustand store
  const updateStore = useCallback(
    (newValue: number[]) => {
      // Ensure values are numbers and properly ordered/clamped before sending
      const min = Math.max(1, newValue[0] ?? lowestPrice);
      const max = Math.max(1, newValue[1] ?? highestPrice);
      const clampedMin = Math.max(min, lowestPrice);
      const clampedMax = Math.min(Math.max(min, max), highestPrice); // Ensure max <= highestPrice

      const currentFilters = useProductFiltersStore.getState().filters;
      const targetFilter = isRight
        ? currentFilters.receive
        : currentFilters.send;

      // Update store only if values actually changed
      if (
        targetFilter.price.min !== clampedMin ||
        targetFilter.price.max !== clampedMax
      ) {
        const newFilters = { ...currentFilters };
        if (isRight) {
          newFilters.receive = {
            ...newFilters.receive,
            price: { min: clampedMin, max: clampedMax },
          };
        } else {
          newFilters.send = {
            ...newFilters.send,
            price: { min: clampedMin, max: clampedMax },
          };
        }
        setFilters(newFilters);
      }
    },
    [isRight, highestPrice, lowestPrice, setFilters],
  );

  // --- User Input Handlers ---

  // Handle slider changes -> Update local state immediately, debounce store update
  const handleChange = useCallback(
    (sliderValue: number | number[]) => {
      if (!Array.isArray(sliderValue)) return;
      isInteractingRef.current = true;

      // Clamp incoming slider values, providing defaults
      const newMin = Math.max(1, sliderValue[0] ?? lowestPrice, lowestPrice);
      const newMax = Math.min(sliderValue[1] ?? highestPrice, highestPrice);
      // Ensure min <= max
      const finalValue = [Math.min(newMin, newMax - 1), newMax];

      setValue(finalValue);

      // Debounce store update
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        isInteractingRef.current = false;
        updateStore(finalValue);
      }, 150); // Debounce for slider
    },
    [updateStore, highestPrice, lowestPrice], // Depend on highestPrice for clamping
  );

  // Handle input changes -> Update local state immediately, debounce store update
  const handleInputChange = useCallback(
    (type: "min" | "max") => (event: ChangeEvent<HTMLInputElement>) => {
      isInteractingRef.current = true;
      const inputVal = Number.isNaN(parseFloat(event.target.value))
        ? 1
        : parseFloat(event.target.value);

      // Use current LOCAL state for comparison/clamping, providing defaults
      const currentMin = value[0] ?? lowestPrice;
      const currentMax = value[1] ?? highestPrice;

      let newMin = currentMin;
      let newMax = currentMax;

      if (type === "min") {
        // Clamp new min: >= lowestPrice, <= currentMax, <= highestPrice
        newMin = Math.max(
          lowestPrice,
          Math.min(inputVal, currentMax, highestPrice),
        );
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
        isInteractingRef.current = false;
        // Pass the guaranteed number array
        updateStore(updatedValue);
      }, 300); // Longer debounce for inputs
    },
    [value, updateStore, highestPrice, lowestPrice],
  );

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // --- Render ---
  return (
    <Accordion className="px-0! bg-transparent" defaultExpandedKeys={["1"]}>
      <AccordionItem
        key="1"
        aria-label="Price"
        className="mt-5 rounded-lg shadow-none!"
        classNames={{
          heading: "font-semibold text-xs leading-4",
          trigger:
            "!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none",
          indicator: "data-[open=true]:-rotate-90 transition text-white/30",
          content: "py-0 text-left flex flex-col gap-2.5",
          title: "text-white/80 text-[13px] font-semibold tracking-wide",
          base: "py-2.5 mt-5 w-full rounded-lg px-4 bg-transparent! shadow-none!",
        }}
        HeadingComponent="div"
        title={t("PAGES.TRADE.FILTERS.PRICE_SELECTOR.TITLE")}
      >
        <div className="mt-2.5 flex gap-2 items-center w-full justify-between max-w-full">
          <Input
            classNames={{
              base: "rounded-lg text-white/80 h-7 flex-1 min-w-0",
              input:
                "outline-none! border-none! ring-0! placeholder:text-white/50 h-7 px-1! text-xs no-spinners caret-white/50",
              innerWrapper: "h-full",
              inputWrapper:
                "h-full min-h-7 pl-2 pr-1 bg-white/4! border border-white/6 rounded-lg shadow-none! after:hidden! group-data-[focus=true]:border-white/10!",
            }}
            id="min-input"
            max={highestPrice}
            min={lowestPrice}
            placeholder="1"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage
                  alt="coin"
                  height={16}
                  src="/images/coin.png"
                  width={16}
                />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[0] ?? 1).toString()}
            onChange={handleInputChange("min")}
          />
          <Divider className="bg-white/15 w-full max-w-2 h-0.5" />
          <Input
            classNames={{
              base: "rounded-lg text-white/80 h-7 flex-1 min-w-0",
              input:
                "outline-none! border-none! ring-0! placeholder:text-white/50 h-7 px-1! text-xs no-spinners caret-white/50",
              innerWrapper: "h-full",
              inputWrapper:
                "h-full min-h-7 pl-2 pr-1 bg-white/4! border border-white/6 rounded-lg shadow-none! after:hidden! group-data-[focus=true]:border-white/10!",
            }}
            id="max-input"
            max={highestPrice}
            min={lowestPrice}
            placeholder="1"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage
                  alt="coin"
                  height={16}
                  src="/images/coin.png"
                  width={16}
                />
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
            track: "w-full px-0 h-[5px] bg-white/10 rounded-full border-x-0",
            filler:
              "w-full bg-linear-to-r from-[#D31027] to-[#EA384D] transition-transform rounded-full",
          }}
          isDisabled={highestPrice === 0}
          maxValue={highestPrice}
          minValue={lowestPrice}
          renderThumb={({ index, ...props }) => (
            <div
              {...props}
              className="group relative p-0.5 top-1/2 rounded-full cursor-grab data-[dragging=true]:cursor-grabbing"
            >
              <div className="absolute -inset-1 rounded-full bg-[#EA384D]/20 blur-md opacity-0 group-data-[dragging=true]:opacity-100 transition-opacity" />
              <span
                className={cn(
                  "block w-3.5 h-3.5 rounded-full border-2 border-white/20 shadow-lg transition-transform group-data-[dragging=true]:scale-125 relative z-10",
                  "bg-linear-to-br from-[#EA384D] to-[#D31027]",
                  "shadow-[0_0_12px_rgba(234,56,77,0.3)]",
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
