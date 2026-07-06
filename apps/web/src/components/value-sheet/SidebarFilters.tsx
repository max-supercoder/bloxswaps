"use client";

import type { ItemDetailsResponseDto } from "@bloxswaps/dto";
import { Accordion, cn } from "@heroui/react";
import { MagnifyingGlassIcon, TrendUpIcon } from "@phosphor-icons/react";
import CheckboxFilterItem from "@web/src/components/trade/filters/CheckboxFilters/CheckboxFilterItem";
import PriceFilter from "@web/src/components/value-sheet/PriceFilter";
import { ItemRarity, SEASONAL_EVENTS } from "@web/src/utils/constants";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo } from "react";

export type SortKey = "name" | "market" | "demand" | "change" | "supply";
export type SortDir = "asc" | "desc";

const RARITY_ORDER: Array<{ name: string; value: ItemRarity }> = [
  { name: "Unique", value: ItemRarity.UNIQUE },
  { name: "Chroma", value: ItemRarity.CHROMA },
  { name: "Vintage", value: ItemRarity.VINTAGE },
  { name: "Ancient", value: ItemRarity.ANCIENT },
  { name: "Godly", value: ItemRarity.GODLY },
  { name: "Legendary", value: ItemRarity.LEGENDARY },
  { name: "Rare", value: ItemRarity.RARE },
  { name: "Uncommon", value: ItemRarity.UNCOMMON },
  { name: "Common", value: ItemRarity.COMMON },
];

const TYPE_ORDER = ["Gun", "Knife", "Misc", "Pet"] as const;
const TYPE_MASK_SRCS: Record<string, string> = {
  Gun: "/images/types/gun.svg",
  Knife: "/images/types/knife.svg",
  Misc: "/images/types/misc.svg",
  Pet: "/images/types/pet.svg",
};

const accordionTriggerClass =
  "w-full px-0 py-2 text-[13px] font-semibold tracking-wide text-white/80 hover:bg-transparent! data-[hovered=true]:bg-transparent! data-[pressed=true]:bg-transparent!";

function FilterSection({
  id,
  label,
  defaultOpen,
  children,
}: {
  id: string;
  label: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Accordion
      className="w-full"
      defaultExpandedKeys={defaultOpen ? [id] : []}
      hideSeparator
    >
      <Accordion.Item id={id} className="rounded-md bg-transparent">
        <Accordion.Trigger className={accordionTriggerClass}>
          {label}
          <Accordion.Indicator className="text-white/30" />
        </Accordion.Trigger>
        <Accordion.Panel className="overflow-visible">
          <Accordion.Body className="overflow-visible px-0 pt-1.5 pb-1">
            {children}
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}

type Props = {
  items: ItemDetailsResponseDto[];
  query: string;
  selectedRarities: string[];
  selectedSeasons: string[];
  selectedTypes: string[];
  priceRange: [number, number];
  priceBounds: [number, number];
  showTrendingOnly: boolean;
  trendingCount: number;
  onQueryChange: (q: string) => void;
  onRarityChange: (r: string[]) => void;
  onSeasonsChange: (s: string[]) => void;
  onTypesChange: (t: string[]) => void;
  onPriceChange: (range: [number, number]) => void;
  onTrendingChange: (value: boolean) => void;
};

export default function SidebarFilters({
  items,
  query,
  selectedRarities,
  selectedSeasons,
  selectedTypes,
  priceRange,
  priceBounds,
  showTrendingOnly,
  trendingCount,
  onQueryChange,
  onRarityChange,
  onSeasonsChange,
  onTypesChange,
  onPriceChange,
  onTrendingChange,
}: Props) {
  const tFilters = useTranslations("PAGES.VALUE_SHEET.FILTERS");

  const rarityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (item.chroma) {
        counts[ItemRarity.CHROMA] = (counts[ItemRarity.CHROMA] || 0) + 1;
        continue;
      }
      const r = (item.rarity || "").toUpperCase();
      if (r) counts[r] = (counts[r] || 0) + 1;
    }
    return counts;
  }, [items]);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (item.type) counts[item.type] = (counts[item.type] || 0) + 1;
    }
    return counts;
  }, [items]);

  // Seasonal events are carried by an item's rarity value. Only surface events
  // that at least one current item belongs to.
  const seasonEvents = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      // Chroma items are categorised as chroma, never a season — match the filter.
      if (item.rarity && !item.chroma)
        counts[item.rarity] = (counts[item.rarity] || 0) + 1;
    }
    return SEASONAL_EVENTS.filter((e) => (counts[e.value] || 0) > 0).map(
      (e) => ({ ...e, count: counts[e.value] || 0 }),
    );
  }, [items]);

  const handleSeasonToggle = (season: string, checked: boolean) => {
    onSeasonsChange(
      checked
        ? [...selectedSeasons, season]
        : selectedSeasons.filter((s) => s !== season),
    );
  };

  const handleTypeToggle = (typeName: string) => {
    onTypesChange(
      selectedTypes.includes(typeName)
        ? selectedTypes.filter((t) => t !== typeName)
        : [...selectedTypes, typeName],
    );
  };

  const handleRarityToggle = (rarity: string, checked: boolean) => {
    onRarityChange(
      checked
        ? [...selectedRarities, rarity]
        : selectedRarities.filter((r) => r !== rarity),
    );
  };

  const selectedRaritySet = useMemo(
    () => new Set(selectedRarities.map((r) => r.toUpperCase())),
    [selectedRarities],
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="group flex h-9 items-center gap-2 border-b border-white/10 transition-colors focus-within:border-accent/50">
        <MagnifyingGlassIcon
          size={14}
          className="ms-0.5 text-white/40 transition-colors group-focus-within:text-white/70"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={tFilters("SEARCH_PLACEHOLDER")}
          aria-label={tFilters("SEARCH_PLACEHOLDER")}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-white placeholder:text-white/40 outline-none py-1"
        />
      </div>

      <button
        type="button"
        aria-pressed={showTrendingOnly}
        onClick={() => onTrendingChange(!showTrendingOnly)}
        className={cn(
          "flex h-9 w-full items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium transition-colors cursor-pointer",
          showTrendingOnly
            ? "border-accent/25 bg-accent/10 text-accent shadow-[0_0_10px_rgba(234,56,77,0.12)]"
            : "border-white/6 bg-white/3 text-white/70 hover:bg-white/6 hover:border-white/10",
        )}
      >
        <TrendUpIcon
          size={15}
          weight="bold"
          className={cn(showTrendingOnly ? "text-accent" : "text-white/45")}
        />
        <span className="flex-1 text-start">{tFilters("TRENDING")}</span>
        {trendingCount > 0 && (
          <span
            className={cn(
              "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold",
              showTrendingOnly
                ? "bg-accent text-white"
                : "bg-white/8 text-white/40",
            )}
          >
            {trendingCount > 99 ? "99+" : trendingCount}
          </span>
        )}
      </button>

      <FilterSection id="price" label={tFilters("PRICE")} defaultOpen>
        <PriceFilter
          lowestPrice={priceBounds[0]}
          highestPrice={priceBounds[1]}
          value={priceRange}
          onChange={onPriceChange}
        />
      </FilterSection>

      <FilterSection id="type" label={tFilters("TYPE")} defaultOpen>
        <div className="grid grid-cols-4 gap-1.5">
          {TYPE_ORDER.map((typeName) => {
            const isActive = selectedTypes.includes(typeName);
            const maskSrc = TYPE_MASK_SRCS[typeName];
            const count = typeCounts[typeName] || 0;
            return (
              <motion.button
                key={typeName}
                type="button"
                whileTap={{ scale: 0.93 }}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-lg p-1.5 pt-2.5 pb-2 cursor-pointer transition-all duration-200 border",
                  isActive
                    ? "bg-accent/10 border-accent/25 shadow-[0_0_10px_rgba(234,56,77,0.12)]"
                    : "bg-white/3 border-white/6 hover:bg-white/6 hover:border-white/10",
                )}
                onClick={() => handleTypeToggle(typeName)}
              >
                {isActive && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg pointer-events-none"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 30%, rgba(234,56,77,0.08) 0%, transparent 70%)",
                    }}
                  />
                )}
                <div
                  aria-hidden="true"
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
                <span
                  className={cn(
                    "text-[9px] font-semibold uppercase tracking-wider transition-colors duration-200 leading-none",
                    isActive ? "text-accent/90" : "text-white/30",
                  )}
                >
                  {typeName}
                </span>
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
      </FilterSection>

      <FilterSection id="rarity" label={tFilters("RARITY")} defaultOpen>
        <div className="flex w-full flex-col gap-0">
          {RARITY_ORDER.map((rarity, index) => (
            <CheckboxFilterItem
              key={rarity.value}
              id={`value-rarity-${rarity.value}`}
              name={rarity.name}
              value={rarity.value}
              count={rarityCounts[rarity.value] || 0}
              isSelected={selectedRaritySet.has(rarity.value)}
              isLast={index === RARITY_ORDER.length - 1}
              onChange={(checked) => handleRarityToggle(rarity.value, checked)}
            />
          ))}
        </div>
      </FilterSection>

      {seasonEvents.length > 0 && (
        <FilterSection id="seasonal" label={tFilters("SEASONAL")} defaultOpen>
          <div className="flex w-full flex-col gap-0">
            {seasonEvents.map((event, index) => (
              <CheckboxFilterItem
                key={event.value}
                id={`value-season-${event.value}`}
                name={event.name}
                value={event.value}
                count={event.count}
                isSelected={selectedSeasons.includes(event.value)}
                isLast={index === seasonEvents.length - 1}
                onChange={(checked) => handleSeasonToggle(event.value, checked)}
              />
            ))}
          </div>
        </FilterSection>
      )}
    </div>
  );
}
