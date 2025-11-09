import { Accordion, AccordionItem, CheckboxGroup } from "@heroui/react";
import { useProductsStore } from "@web/src/stores/products";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { ItemRarity } from "@web/src/utils/constants";
import { useCallback, useEffect, useRef, useState } from "react";
import RarityFilterItem from "./RarityFilterItem";

interface RarityFiltersProps {
  isRight?: boolean;
}

export default function RarityFilters({ isRight = false }: RarityFiltersProps) {
  // Subscribe to the relevant filters directly from the store
  const rarityFilters = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.rarity : state.filters.send.rarity,
  );

  // Get items from the store based on which side we're on
  const items = useProductsStore((state) => (isRight ? state.allReceiveItems : state.allSendItems));

  // Local state for selected values
  const [selected, setSelected] = useState<string[]>(rarityFilters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);

  // Reference to prevent circular updates
  const isUpdatingRef = useRef(false);

  // Update local state when store changes
  useEffect(() => {
    if (isUpdatingRef.current) return;
    setSelected(rarityFilters);
  }, [rarityFilters]);

  const handleRarityChange = useCallback(
    (rarity: string[]) => {
      // Set flag to prevent circular updates
      isUpdatingRef.current = true;

      // Update local state
      setSelected(rarity);

      // Get current filters
      const currentFilters = useProductFiltersStore.getState().filters;

      // Create new filters object that only updates the relevant side
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = {
          ...newFilters.receive,
          rarity: rarity,
        };
      } else {
        newFilters.send = {
          ...newFilters.send,
          rarity: rarity,
        };
      }

      // Update store
      setFilters(newFilters);

      // Reset flag
      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 0);
    },
    [isRight, setFilters],
  );

  // Generate counts dynamically from the store items
  const counts: Record<string, number> =
    items.length > 0
      ? items.reduce((acc: Record<string, number>, item) => {
          if (item.chroma) {
            const rarity = ItemRarity.CHROMA;
            acc[rarity] = (acc[rarity] || 0) + 1;
          } else {
            const rarity = item.rarity;
            acc[rarity] = (acc[rarity] || 0) + 1;
          }
          return acc;
        }, {})
      : {};

  const filterData = [
    {
      name: "Unique",
      value: ItemRarity.UNIQUE,
      count: counts[ItemRarity.UNIQUE] || 0,
    },
    {
      name: "Chroma",
      value: ItemRarity.CHROMA,
      count: counts[ItemRarity.CHROMA] || 0,
    },
    {
      name: "Vintage",
      value: ItemRarity.VINTAGE,
      count: counts[ItemRarity.VINTAGE] || 0,
    },
    {
      name: "Ancient",
      value: ItemRarity.ANCIENT,
      count: counts[ItemRarity.ANCIENT] || 0,
    },
    {
      name: "Godly",
      value: ItemRarity.GODLY,
      count: counts[ItemRarity.GODLY] || 0,
    },
    {
      name: "Legendary",
      value: ItemRarity.LEGENDARY,
      count: counts[ItemRarity.LEGENDARY] || 0,
    },
    {
      name: "Rare",
      value: ItemRarity.RARE,
      count: counts[ItemRarity.RARE] || 0,
    },
    {
      name: "Uncommon",
      value: ItemRarity.UNCOMMON,
      count: counts[ItemRarity.UNCOMMON] || 0,
    },
    {
      name: "Common",
      value: ItemRarity.COMMON,
      count: counts[ItemRarity.COMMON] || 0,
    },
  ];

  return (
    <Accordion className="!px-0 bg-transparent" defaultExpandedKeys={["1"]}>
      <AccordionItem
        key="1"
        aria-label="Rarity"
        className="mt-5 rounded-lg !shadow-none"
        classNames={{
          heading: "font-semibold text-xs leading-4",
          trigger: "!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none",
          indicator: "data-[open=true]:-rotate-90 transition",
          content: "py-0 text-foreground-foreground text-left flex flex-col gap-2.5",
          title: "text-white text-[14px] font-semibold ",
          base: "p-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md",
        }}
        title="Rarity:"
      >
        <div className="mt-2.5 w-full">
          <CheckboxGroup
            classNames={{
              base: "w-full",
              wrapper: "flex flex-col gap-0",
            }}
            value={selected}
            onValueChange={handleRarityChange}
          >
            {filterData.map((item, index) => (
              <RarityFilterItem
                key={item.name}
                count={item.count}
                isLast={index === filterData.length - 1}
                name={item.name}
                value={item.value}
              />
            ))}
          </CheckboxGroup>
        </div>
      </AccordionItem>
    </Accordion>
  );
}
