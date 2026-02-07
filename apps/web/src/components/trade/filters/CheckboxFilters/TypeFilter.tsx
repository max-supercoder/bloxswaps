import { Accordion, AccordionItem, CheckboxGroup } from "@heroui/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CheckboxFilterItem from "./CheckboxFilterItem";

interface TypeFilterProps {
  isRight?: boolean;
}

export default function TypeFilter({ isRight = false }: TypeFilterProps) {
  // Get items from the store based on which side we're on
  const items = useProductsStore((state) => (isRight ? state.allReceiveItems : state.allSendItems));

  const t = useTranslations();

  // Subscribe to the relevant filters directly from the store
  const typeFilters = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.type : state.filters.send.type,
  );

  // Local state for selected values
  const [selected, setSelected] = useState<string[]>(typeFilters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);

  // Reference to prevent circular updates
  const isUpdatingRef = useRef(false);

  // Update local state when store changes
  useEffect(() => {
    if (isUpdatingRef.current) return;
    setSelected(typeFilters);
  }, [typeFilters]);

  const handleTypeChange = useCallback(
    (type: string[]) => {
      // Set flag to prevent circular updates
      isUpdatingRef.current = true;

      // Update local state
      setSelected(type);

      // Get current filters
      const currentFilters = useProductFiltersStore.getState().filters;

      // Create new filters object that only updates the relevant side
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = {
          ...newFilters.receive,
          type: type,
        };
      } else {
        newFilters.send = {
          ...newFilters.send,
          type: type,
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
          const itemType = item.type;
          if (itemType) {
            acc[itemType] = (acc[itemType] || 0) + 1;
          }
          return acc;
        }, {})
      : {};

  // Generate unique sorted types
  const types = useMemo(
    () => Array.from(new Set(items.map((i) => i.type).filter(Boolean))).sort(),
    [items],
  );

  // Generate filter data array
  const filterData = types.map((type) => ({
    name: type,
    value: type,
    count: counts[type] || 0,
  }));

  return (
    <Accordion className="px-0! bg-transparent" defaultExpandedKeys={["1"]}>
      <AccordionItem
        key="1"
        aria-label="Type"
        className="mt-5 rounded-lg shadow-none!"
        classNames={{
          heading: "font-semibold text-xs leading-4",
          trigger: "!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none",
          indicator: "data-[open=true]:-rotate-90 transition",
          content: "py-0 text-foreground-foreground text-left flex flex-col gap-2.5",
          title: "text-white text-[14px] font-semibold ",
          base: "p-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md",
        }}
        HeadingComponent="div"
        title={t("PAGES.VALUE_SHEET.FILTERS.TYPE")}
      >
        <div className="mt-2.5 w-full">
          <CheckboxGroup
            classNames={{
              base: "w-full",
              wrapper: "flex flex-col gap-0",
            }}
            value={selected}
            onValueChange={handleTypeChange}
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
