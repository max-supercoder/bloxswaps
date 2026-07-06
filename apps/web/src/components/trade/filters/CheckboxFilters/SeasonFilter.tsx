import { Accordion } from "@heroui/react";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useProductsStore } from "@web/src/stores/products";
import { SEASONAL_EVENTS } from "@web/src/utils/constants";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import CheckboxFilterItem from "./CheckboxFilterItem";

interface SeasonFilterProps {
  isRight?: boolean;
}

export default function SeasonFilter({ isRight = false }: SeasonFilterProps) {
  const t = useTranslations("PAGES.VALUE_SHEET.FILTERS");
  const seasonFilters = useProductFiltersStore((state) =>
    isRight ? state.filters.receive.seasons : state.filters.send.seasons,
  );

  const items = useProductsStore((state) =>
    isRight ? state.allReceiveItems : state.allSendItems,
  );

  const [selected, setSelected] = useState<string[]>(seasonFilters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);

  const isUpdatingRef = useRef(false);

  useEffect(() => {
    if (isUpdatingRef.current) return;
    setSelected(seasonFilters);
  }, [seasonFilters]);

  const handleSeasonChange = useCallback(
    (seasons: string[]) => {
      isUpdatingRef.current = true;

      setSelected(seasons);

      const currentFilters = useProductFiltersStore.getState().filters;
      const newFilters = { ...currentFilters };

      if (isRight) {
        newFilters.receive = { ...newFilters.receive, seasons };
      } else {
        newFilters.send = { ...newFilters.send, seasons };
      }

      setFilters(newFilters);

      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 0);
    },
    [isRight, setFilters],
  );

  const handleSeasonToggle = useCallback(
    (season: string, checked: boolean) => {
      const nextSelection = checked
        ? [...selected, season]
        : selected.filter((current) => current !== season);

      handleSeasonChange(nextSelection);
    },
    [handleSeasonChange, selected],
  );

  const counts: Record<string, number> = items.reduce(
    (acc: Record<string, number>, item) => {
      // Chroma items are categorised as chroma, never a season — match the filter.
      if (item.rarity && !item.chroma)
        acc[item.rarity] = (acc[item.rarity] || 0) + 1;
      return acc;
    },
    {},
  );

  // Only surface events that at least one current item belongs to — Easter,
  // Valentines and Summer appear automatically once tagged items exist.
  const events = SEASONAL_EVENTS.filter(
    (event) => (counts[event.value] || 0) > 0,
  );

  if (events.length === 0) return null;

  return (
    <Accordion
      className="mt-3 w-full"
      defaultExpandedKeys={["seasons"]}
      hideSeparator
    >
      <Accordion.Item id="seasons" className="rounded-lg bg-transparent">
        <div className="flex">
          <Accordion.Trigger className="px-0 py-2.5 text-[13px] font-semibold tracking-wide text-white/80 hover:bg-transparent! data-[hovered=true]:bg-transparent! data-[pressed=true]:bg-transparent!">
            {t("SEASONAL")}
            <Accordion.Indicator className="text-white/30" />
          </Accordion.Trigger>
        </div>
        <Accordion.Panel>
          <Accordion.Body className="px-0 pt-2.5 pb-0">
            <div className="flex w-full flex-col gap-0">
              {events.map((event, index) => (
                <CheckboxFilterItem
                  id={`${isRight ? "receive" : "send"}-season-${event.value}`}
                  key={event.value}
                  count={counts[event.value] || 0}
                  isLast={index === events.length - 1}
                  isSelected={selected.includes(event.value)}
                  name={event.name}
                  value={event.value}
                  onChange={(checked) =>
                    handleSeasonToggle(event.value, checked)
                  }
                />
              ))}
            </div>
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
