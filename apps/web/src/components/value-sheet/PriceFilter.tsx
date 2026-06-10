"use client";

import { InputGroup, Separator, Slider, TextField } from "@heroui/react";
import AnimatedImage from "@web/src/components/ui/common/AnimatedImage";
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type Props = {
  lowestPrice: number;
  highestPrice: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
};

export default function PriceFilter({
  lowestPrice,
  highestPrice,
  value,
  onChange,
}: Props) {
  const [local, setLocal] = useState<[number, number]>(value);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const isInteractingRef = useRef(false);

  useEffect(() => {
    if (isInteractingRef.current) return;
    setLocal((prev) =>
      prev[0] === value[0] && prev[1] === value[1] ? prev : value,
    );
  }, [value]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const commit = useCallback(
    (next: [number, number]) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        isInteractingRef.current = false;
        onChange(next);
      }, 200);
    },
    [onChange],
  );

  const handleSlider = useCallback(
    (sliderValue: number | number[]) => {
      if (!Array.isArray(sliderValue)) return;
      isInteractingRef.current = true;
      const newMin = Math.max(lowestPrice, sliderValue[0] ?? lowestPrice);
      const newMax = Math.min(sliderValue[1] ?? highestPrice, highestPrice);
      const next: [number, number] = [
        Math.min(newMin, newMax),
        Math.max(newMin, newMax),
      ];
      setLocal(next);
      commit(next);
    },
    [highestPrice, lowestPrice, commit],
  );

  const handleInput = useCallback(
    (which: "min" | "max") => (event: ChangeEvent<HTMLInputElement>) => {
      isInteractingRef.current = true;
      const inputVal = Number.isNaN(parseFloat(event.target.value))
        ? lowestPrice
        : parseFloat(event.target.value);
      const [curMin, curMax] = local;
      let newMin = curMin;
      let newMax = curMax;
      if (which === "min") {
        newMin = Math.max(
          lowestPrice,
          Math.min(inputVal, curMax, highestPrice),
        );
      } else {
        newMax = Math.min(highestPrice, Math.max(inputVal, curMin));
      }
      const next: [number, number] = [newMin, newMax];
      setLocal(next);
      commit(next);
    },
    [local, highestPrice, lowestPrice, commit],
  );

  return (
    <div className="px-2.5 pt-1.5 pb-1 overflow-visible">
      <div className="flex w-full max-w-full items-center justify-between gap-2">
        <TextField
          aria-label="Minimum price"
          className="min-w-0 flex-1"
          name="min-price"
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
              max={highestPrice}
              min={lowestPrice}
              placeholder="1"
              step={1}
              type="number"
              value={Math.round(local[0]).toString()}
              onChange={handleInput("min")}
            />
          </InputGroup>
        </TextField>
        <Separator className="bg-white/15 w-full max-w-2 h-0.5" />
        <TextField
          aria-label="Maximum price"
          className="min-w-0 flex-1"
          name="max-price"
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
              max={highestPrice}
              min={lowestPrice}
              placeholder="1"
              step={1}
              type="number"
              value={Math.round(local[1]).toString()}
              onChange={handleInput("max")}
            />
          </InputGroup>
        </TextField>
      </div>

      <Slider
        aria-label="Price range"
        className="mt-2.5 w-full overflow-visible transition-all"
        isDisabled={highestPrice === 0 || lowestPrice === highestPrice}
        maxValue={highestPrice}
        minValue={lowestPrice}
        step={1}
        value={local}
        onChange={handleSlider}
      >
        <Slider.Track className="h-[5px] w-full overflow-visible rounded-full border-x-0 bg-white/10 px-0">
          {({ state }) => (
            <>
              <Slider.Fill className="w-full rounded-full bg-linear-to-r from-[#D31027] to-accent transition-transform" />
              {state.values.map((_, index) => (
                <Slider.Thumb
                  key={index === 0 ? "price-thumb-min" : "price-thumb-max"}
                  className="relative h-auto w-auto rounded-full bg-transparent p-0.5 shadow-none before:pointer-events-none before:absolute before:-inset-1 before:rounded-full before:bg-accent/20 before:opacity-0 before:blur-md before:transition-opacity before:content-[''] after:relative after:z-10 after:block after:h-3.5 after:w-3.5 after:rounded-full after:border-2 after:border-white/20 after:bg-linear-to-br after:from-accent after:to-[#D31027] after:shadow-[0_0_12px_rgba(234,56,77,0.3)] after:transition-transform after:content-[''] data-[dragging=true]:cursor-grabbing data-[dragging=true]:before:opacity-100 data-[dragging=true]:after:scale-125 data-[focus-visible=true]:ring-0"
                  index={index}
                />
              ))}
            </>
          )}
        </Slider.Track>
      </Slider>
    </div>
  );
}
