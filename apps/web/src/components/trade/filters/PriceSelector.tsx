import {
  Accordion,
  InputGroup,
  Separator,
  Slider,
  TextField,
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
  const [value, setValue] = useState<number[]>([lowestPrice, highestPrice]);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isInteractingRef = useRef(false);
  const setFilters = useProductFiltersStore((state) => state.setFilters);
  const storePriceFilter = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.price : state.filters.send.price,
  );

  useEffect(() => {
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
  }, [storePriceFilter.min, storePriceFilter.max, lowestPrice, highestPrice]);

  const updateStore = useCallback(
    (newValue: number[]) => {
      const min = Math.max(lowestPrice, newValue[0] ?? lowestPrice);
      const max = Math.max(lowestPrice, newValue[1] ?? highestPrice);
      const clampedMin = Math.min(min, highestPrice);
      const clampedMax = Math.min(Math.max(min, max), highestPrice);

      const currentFilters = useProductFiltersStore.getState().filters;
      const targetFilter = isRight
        ? currentFilters.receive
        : currentFilters.send;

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
    [highestPrice, isRight, lowestPrice, setFilters],
  );

  const handleChange = useCallback(
    (sliderValue: number | number[]) => {
      if (!Array.isArray(sliderValue)) return;
      isInteractingRef.current = true;

      const newMin = Math.max(lowestPrice, sliderValue[0] ?? lowestPrice);
      const newMax = Math.min(sliderValue[1] ?? highestPrice, highestPrice);
      const finalValue = [Math.min(newMin, newMax), Math.max(newMin, newMax)];

      setValue(finalValue);

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        isInteractingRef.current = false;
        updateStore(finalValue);
      }, 150);
    },
    [highestPrice, lowestPrice, updateStore],
  );

  const handleInputChange = useCallback(
    (type: "min" | "max") => (event: ChangeEvent<HTMLInputElement>) => {
      isInteractingRef.current = true;
      const inputVal = Number.isNaN(parseFloat(event.target.value))
        ? lowestPrice
        : parseFloat(event.target.value);

      const currentMin = value[0] ?? lowestPrice;
      const currentMax = value[1] ?? highestPrice;

      let newMin = currentMin;
      let newMax = currentMax;

      if (type === "min") {
        newMin = Math.max(
          lowestPrice,
          Math.min(inputVal, currentMax, highestPrice),
        );
      } else {
        newMax = Math.min(highestPrice, Math.max(inputVal, currentMin));
      }

      const updatedValue: number[] = [newMin, newMax];
      setValue(updatedValue);

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        isInteractingRef.current = false;
        updateStore(updatedValue);
      }, 300);
    },
    [value, highestPrice, lowestPrice, updateStore],
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return (
    <Accordion
      className="mt-3 w-full"
      defaultExpandedKeys={["price"]}
      hideSeparator
    >
      <Accordion.Item id="price" className="rounded-lg bg-transparent">
        <Accordion.Heading>
          <Accordion.Trigger className="px-0 py-2.5 text-[13px] font-semibold tracking-wide text-white/80 hover:bg-transparent! data-[hovered=true]:bg-transparent! data-[pressed=true]:bg-transparent!">
            {t("PAGES.TRADE.FILTERS.PRICE_SELECTOR.TITLE")}
            <Accordion.Indicator className="text-white/30" />
          </Accordion.Trigger>
        </Accordion.Heading>
        <Accordion.Panel className="overflow-visible">
          <Accordion.Body className="overflow-visible px-0 pt-2.5 pb-2.5">
            <div className="flex w-full max-w-full items-center justify-between gap-2">
              <TextField
                aria-label="Minimum price"
                className="min-w-0 flex-1"
                name={`${isRight ? "receive" : "send"}-min-price`}
              >
                <InputGroup className="h-7 min-h-7 rounded-lg border border-white/6 bg-white/4 shadow-none transition-colors focus-within:border-white/10">
                  <InputGroup.Prefix className="pl-2 pr-1 text-white/80">
                    <AnimatedImage
                      alt="coin"
                      height={16}
                      src="/images/coin.png"
                      width={16}
                    />
                  </InputGroup.Prefix>
                  <InputGroup.Input
                    className="w-full min-w-0 bg-transparent px-1 py-0 text-xs text-white/80 caret-white/50 outline-none placeholder:text-white/50 no-spinners"
                    id="min-input"
                    max={highestPrice}
                    min={lowestPrice}
                    placeholder="1"
                    step={1}
                    type="number"
                    value={Math.round(value[0] ?? 1).toString()}
                    onChange={handleInputChange("min")}
                  />
                </InputGroup>
              </TextField>
              <Separator className="bg-white/15 w-full max-w-2 h-0.5" />
              <TextField
                aria-label="Maximum price"
                className="min-w-0 flex-1"
                name={`${isRight ? "receive" : "send"}-max-price`}
              >
                <InputGroup className="h-7 min-h-7 rounded-lg border border-white/6 bg-white/4 shadow-none transition-colors focus-within:border-white/10">
                  <InputGroup.Prefix className="pl-2 pr-1 text-white/80">
                    <AnimatedImage
                      alt="coin"
                      height={16}
                      src="/images/coin.png"
                      width={16}
                    />
                  </InputGroup.Prefix>
                  <InputGroup.Input
                    className="w-full min-w-0 bg-transparent px-1 py-0 text-xs text-white/80 caret-white/50 outline-none placeholder:text-white/50 no-spinners"
                    id="max-input"
                    max={highestPrice}
                    min={lowestPrice}
                    placeholder="1"
                    step={1}
                    type="number"
                    value={Math.round(value[1] ?? 1).toString()}
                    onChange={handleInputChange("max")}
                  />
                </InputGroup>
              </TextField>
            </div>

            <Slider
              aria-label={t("PAGES.TRADE.FILTERS.PRICE_SELECTOR.TITLE")}
              className="mt-2.5 w-full overflow-visible transition-all"
              isDisabled={highestPrice === 0}
              maxValue={highestPrice}
              minValue={lowestPrice}
              step={1}
              value={value}
              onChange={handleChange}
            >
              <Slider.Track className="h-[5px] w-full overflow-visible rounded-full border-x-0 bg-white/10 px-0">
                {({ state }) => (
                  <>
                    <Slider.Fill className="w-full rounded-full bg-linear-to-r from-[#D31027] to-[#EA384D] transition-transform" />
                    {state.values.map((_, index) => (
                      <Slider.Thumb
                        key={
                          index === 0 ? "price-thumb-min" : "price-thumb-max"
                        }
                        className="relative h-auto w-auto rounded-full bg-transparent p-0.5 shadow-none before:pointer-events-none before:absolute before:-inset-1 before:rounded-full before:bg-[#EA384D]/20 before:opacity-0 before:blur-md before:transition-opacity before:content-[''] after:relative after:z-10 after:block after:h-3.5 after:w-3.5 after:rounded-full after:border-2 after:border-white/20 after:bg-linear-to-br after:from-[#EA384D] after:to-[#D31027] after:shadow-[0_0_12px_rgba(234,56,77,0.3)] after:transition-transform after:content-[''] data-[dragging=true]:cursor-grabbing data-[dragging=true]:before:opacity-100 data-[dragging=true]:after:scale-125 data-[focus-visible=true]:ring-0"
                        index={index}
                      />
                    ))}
                  </>
                )}
              </Slider.Track>
            </Slider>
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
