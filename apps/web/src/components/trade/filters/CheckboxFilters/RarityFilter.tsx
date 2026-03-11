import { Accordion, AccordionItem, CheckboxGroup } from "@heroui/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { ItemRarity } from "@web/src/utils/constants";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import CheckboxFilterItem from "./CheckboxFilterItem";

interface RarityFiltersProps {
  isRight?: boolean;
}

export default function RarityFilter({ isRight = false }: RarityFiltersProps) {
  const t = useTranslations("PAGES.VALUE_SHEET.FILTERS");
  const rarityFilters = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.rarity : state.filters.send.rarity,
  );

  const items = useProductsStore((state) =>
    isRight ? state.allReceiveItems : state.allSendItems,
  );

  const [selected, setSelected] = useState<string[]>(rarityFilters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);

  const isUpdatingRef = useRef(false);

  useEffect(() => {
    if (isUpdatingRef.current) return;
    setSelected(rarityFilters);
  }, [rarityFilters]);

  const handleRarityChange = useCallback(
    (rarity: string[]) => {
      isUpdatingRef.current = true;

      setSelected(rarity);

      const currentFilters = useProductFiltersStore.getState().filters;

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

      setFilters(newFilters);

      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 0);
    },
    [isRight, setFilters],
  );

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
    <Accordion className="px-0! bg-transparent" defaultExpandedKeys={["1"]}>
      <AccordionItem
        key="1"
        aria-label="Rarity"
        className="mt-5 rounded-lg shadow-none!"
        classNames={{
          heading: "font-semibold text-xs leading-4",
          trigger:
            "!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none",
          indicator: "data-[open=true]:-rotate-90 transition text-white/30",
          content: "py-0 text-left flex flex-col gap-2.5",
          title: "text-white/80 text-[13px] font-semibold tracking-wide",
          base: "p-2.5 mt-5 w-full rounded-lg bg-transparent! shadow-none!",
        }}
        HeadingComponent="div"
        title={t("RARITY")}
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
              <CheckboxFilterItem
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
