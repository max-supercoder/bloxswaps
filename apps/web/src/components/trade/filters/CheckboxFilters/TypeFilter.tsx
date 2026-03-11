import { cn } from "@heroui/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { motion } from "framer-motion";
import { memo, useCallback, useEffect, useRef, useState } from "react";

interface TypeFilterProps {
  isRight?: boolean;
}

/** Maps item type names to their vectorized SVG mask paths */
const TYPE_MASK_SRCS: Record<string, string> = {
  Gun: "/images/types/gun.svg",
  Knife: "/images/types/knife.svg",
  Misc: "/images/types/misc.svg",
  Pet: "/images/types/pet.svg",
};

function TypeFilter({ isRight = false }: TypeFilterProps) {
  const items = useProductsStore((state) =>
    isRight ? state.allReceiveItems : state.allSendItems,
  );

  const typeFilters = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.type : state.filters.send.type,
  );

  const [selected, setSelected] = useState<string[]>(typeFilters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);
  const isUpdatingRef = useRef(false);

  useEffect(() => {
    if (isUpdatingRef.current) return;
    setSelected(typeFilters);
  }, [typeFilters]);

  const handleToggle = useCallback(
    (type: string) => {
      isUpdatingRef.current = true;

      const newSelected = selected.includes(type)
        ? selected.filter((t) => t !== type)
        : [...selected, type];

      setSelected(newSelected);

      const currentFilters = useProductFiltersStore.getState().filters;
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = { ...newFilters.receive, type: newSelected };
      } else {
        newFilters.send = { ...newFilters.send, type: newSelected };
      }

      setFilters(newFilters);

      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 0);
    },
    [isRight, setFilters, selected],
  );

  const counts: Record<string, number> =
    items.length > 0
      ? items.reduce((acc: Record<string, number>, item) => {
          const itemType = item.type;
          if (itemType) {
            acc[itemType] = (acc[itemType] || 0) + 1;
          }
          return acc;
        }, {})
      : {};

  const ALL_TYPES = ["Gun", "Knife", "Misc", "Pet"] as const;

  const types = ALL_TYPES;

  return (
    <div className="w-full mt-3">
      <div className="grid grid-cols-4 gap-1.5">
        {types.map((type) => {
          const isActive = selected.includes(type);
          const maskSrc = TYPE_MASK_SRCS[type];
          const count = counts[type] || 0;

          return (
            <motion.button
              key={type}
              type="button"
              whileTap={{ scale: 0.93 }}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 rounded-lg p-1.5 pt-2.5 pb-2 cursor-pointer transition-all duration-200",
                "border",
                isActive
                  ? "bg-accent/10 border-accent/25 shadow-[0_0_10px_rgba(234,56,77,0.12)]"
                  : "bg-white/3 border-white/6 hover:bg-white/6 hover:border-white/10",
              )}
              onClick={() => handleToggle(type)}
            >
              {/* Glow effect when active */}
              {isActive && (
                <div
                  className="absolute inset-0 rounded-lg pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 30%, rgba(234,56,77,0.08) 0%, transparent 70%)",
                  }}
                />
              )}

              {/* Masked icon — uses vectorized SVG as CSS mask */}
              <div
                className={cn(
                  "w-6 h-6 transition-all duration-200",
                  isActive ? "bg-accent" : "bg-white/25",
                )}
                style={
                  maskSrc
                    ? {
                        maskImage: `url(${maskSrc})`,
                        WebkitMaskImage: `url(${maskSrc})`,
                        maskSize: "contain",
                        WebkitMaskSize: "contain",
                        maskRepeat: "no-repeat",
                        WebkitMaskRepeat: "no-repeat",
                        maskPosition: "center",
                        WebkitMaskPosition: "center",
                      }
                    : undefined
                }
              />

              {/* Label */}
              <span
                className={cn(
                  "text-[9px] font-semibold uppercase tracking-wider transition-colors duration-200 leading-none",
                  isActive ? "text-accent/90" : "text-white/30",
                )}
              >
                {type}
              </span>

              {/* Count badge */}
              {count > 0 && (
                <span
                  className={cn(
                    "absolute -top-1 -right-1 min-w-3.5 h-3.5 flex items-center justify-center rounded-full text-[8px] font-bold px-0.5 transition-colors duration-200",
                    isActive
                      ? "bg-accent text-white"
                      : "bg-white/8 text-white/35",
                  )}
                >
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export default memo(TypeFilter);
