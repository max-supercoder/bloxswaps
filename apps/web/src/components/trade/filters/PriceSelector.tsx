import { Accordion, NumberField, Separator, Slider } from "@heroui/react";
import type { Filter } from "@web/src/stores/productFilters";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import AnimatedImage from "../../ui/common/AnimatedImage";

interface PriceSelectorProps {
  highestPrice: Filter["price"]["max"];
  lowestPrice: Filter["price"]["min"];
  isRight?: boolean;
}

const PRICE_STEP = 1;

const PRICE_FORMAT_OPTIONS = {
  useGrouping: false,
  maximumFractionDigits: 2,
} as const;

const FIELD_GROUP_CLASS =
  "flex h-7 min-h-7 items-center rounded-lg border border-white/6 bg-white/4 shadow-none transition-colors focus-within:border-white/10";
const FIELD_INPUT_CLASS =
  "w-full min-w-0 bg-transparent px-3 py-0 text-xs text-white/80 caret-white/50 outline-none placeholder:text-white/50";

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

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

  const [minField = lowestPrice, maxField = highestPrice] = value;

  const price: Filter["price"] = {
    min: Math.min(minField, maxField),
    max: Math.max(minField, maxField),
  };

  useEffect(() => {
    if (isInteractingRef.current) return;

    const storeMin = clamp(
      storePriceFilter.min ?? lowestPrice,
      lowestPrice,
      highestPrice,
    );
    const storeMax = clamp(
      storePriceFilter.max ?? highestPrice,
      storeMin,
      highestPrice,
    );

    setValue((prev) =>
      prev[0] === storeMin && prev[1] === storeMax
        ? prev
        : [storeMin, storeMax],
    );
  }, [storePriceFilter.min, storePriceFilter.max, lowestPrice, highestPrice]);

  const updateStore = (bounds: number[]) => {
    const [first = lowestPrice, second = highestPrice] = bounds;
    const currentFilters = useProductFiltersStore.getState().filters;
    const newFilters = { ...currentFilters };
    const newPrice: Filter["price"] = {
      min: Math.min(first, second),
      max: Math.max(first, second),
    };

    if (isRight) {
      newFilters.receive = { ...newFilters.receive, price: newPrice };
    } else {
      newFilters.send = { ...newFilters.send, price: newPrice };
    }

    setFilters(newFilters);
  };

  // NumberField only commits on blur/Enter, so the filter is driven off the raw input event
  // instead. react-aria reformats the field's text only when the parsed number changes, so
  // feeding each keystroke straight back leaves partial input like "2." intact.
  const handleBoundInput = (bound: "min" | "max", rawValue: string) => {
    const typed = parseFloat(rawValue);
    if (Number.isNaN(typed)) return;

    isInteractingRef.current = true;

    const bounds =
      bound === "min"
        ? [clamp(typed, lowestPrice, highestPrice), maxField]
        : [minField, clamp(typed, lowestPrice, highestPrice)];

    setValue(bounds);
    updateStore(bounds);
  };

  // Settle the fields back into ascending order once the user is done typing.
  const handleBoundBlur = () => {
    isInteractingRef.current = false;
    setValue([price.min, price.max]);
  };

  const handleSliderChange = (sliderValue: number | number[]) => {
    if (!Array.isArray(sliderValue)) return;
    isInteractingRef.current = true;

    setValue(sliderValue);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      isInteractingRef.current = false;
      updateStore(sliderValue);
    }, 150);
  };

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
        <div className="flex">
          <Accordion.Trigger className="px-0 py-2.5 text-[13px] font-semibold tracking-wide text-white/80 hover:bg-transparent! data-[hovered=true]:bg-transparent! data-[pressed=true]:bg-transparent!">
            {t("PAGES.TRADE.FILTERS.PRICE_SELECTOR.TITLE")}
            <Accordion.Indicator className="text-white/30" />
          </Accordion.Trigger>
        </div>
        <Accordion.Panel className="overflow-visible">
          <Accordion.Body className="overflow-visible px-0 pt-2.5 pb-2.5">
            <div className="flex w-full max-w-full items-center justify-between gap-2">
              <NumberField
                aria-label="Minimum price"
                className="min-w-0 flex-1"
                formatOptions={PRICE_FORMAT_OPTIONS}
                maxValue={highestPrice}
                minValue={lowestPrice}
                name={`${isRight ? "receive" : "send"}-min-price`}
                value={minField}
              >
                <NumberField.Group className={FIELD_GROUP_CLASS}>
                  <AnimatedImage
                    alt="coin"
                    className="ms-2 me-1 shrink-0"
                    height={16}
                    src="/images/coin.png"
                    width={16}
                  />
                  <NumberField.Input
                    className={FIELD_INPUT_CLASS}
                    id="min-input"
                    placeholder={lowestPrice.toString()}
                    onBlur={handleBoundBlur}
                    onInput={(event) =>
                      handleBoundInput("min", event.currentTarget.value)
                    }
                  />
                </NumberField.Group>
              </NumberField>
              <Separator className="bg-white/15 w-full max-w-2 h-0.5" />
              <NumberField
                aria-label="Maximum price"
                className="min-w-0 flex-1"
                formatOptions={PRICE_FORMAT_OPTIONS}
                maxValue={highestPrice}
                minValue={lowestPrice}
                name={`${isRight ? "receive" : "send"}-max-price`}
                value={maxField}
              >
                <NumberField.Group className={FIELD_GROUP_CLASS}>
                  <AnimatedImage
                    alt="coin"
                    className="ms-2 me-1 shrink-0"
                    height={16}
                    src="/images/coin.png"
                    width={16}
                  />
                  <NumberField.Input
                    className={FIELD_INPUT_CLASS}
                    id="max-input"
                    placeholder={highestPrice.toString()}
                    onBlur={handleBoundBlur}
                    onInput={(event) =>
                      handleBoundInput("max", event.currentTarget.value)
                    }
                  />
                </NumberField.Group>
              </NumberField>
            </div>

            <Slider
              aria-label={t("PAGES.TRADE.FILTERS.PRICE_SELECTOR.TITLE")}
              className="mt-2.5 w-full overflow-visible transition-all"
              isDisabled={highestPrice === 0}
              maxValue={highestPrice}
              minValue={lowestPrice}
              step={PRICE_STEP}
              value={[price.min, price.max]}
              onChange={handleSliderChange}
            >
              <Slider.Track className="h-[5px] w-full overflow-visible rounded-full border-x-0 bg-white/10 px-0">
                {({ state }) => (
                  <>
                    <Slider.Fill className="w-full rounded-full bg-linear-to-r from-[#D31027] to-accent transition-transform" />
                    {state.values.map((_, index) => (
                      <Slider.Thumb
                        key={
                          index === 0 ? "price-thumb-min" : "price-thumb-max"
                        }
                        className="relative h-auto w-auto rounded-full bg-transparent p-0.5 shadow-none before:pointer-events-none before:absolute before:-inset-1 before:rounded-full before:bg-accent/20 before:opacity-0 before:blur-md before:transition-opacity before:content-[''] after:relative after:z-10 after:block after:h-3.5 after:w-3.5 after:rounded-full after:border-2 after:border-white/20 after:bg-linear-to-br after:from-accent after:to-[#D31027] after:shadow-[0_0_12px_rgba(234,56,77,0.3)] after:transition-transform after:content-[''] data-[dragging=true]:cursor-grabbing data-[dragging=true]:before:opacity-100 data-[dragging=true]:after:scale-125 data-[focus-visible=true]:ring-0"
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
