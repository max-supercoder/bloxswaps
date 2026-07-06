"use client";

import { cn, ScrollShadow, Separator } from "@heroui/react";
import {
  FunnelIcon,
  MagnifyingGlassIcon,
  TrendUpIcon,
  XIcon,
} from "@phosphor-icons/react";
import { getRarityColor } from "@web/src/components/trade/cards/utils/color";
import { SEASONAL_EVENTS } from "@web/src/utils/constants";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

const seasonName = (value: string) =>
  SEASONAL_EVENTS.find((e) => e.value === value)?.name ?? value;

const CHROMA_CONIC =
  "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)";

const formatPrice = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 0 });

const capitalize = (s: string) =>
  s.length === 0 ? s : s[0]?.toUpperCase() + s.slice(1).toLowerCase();

const cellBase =
  "inline-flex h-full shrink-0 items-center bg-white/5 border border-white/8 transition-colors";
const cellInteractive = cn(
  cellBase,
  "hover:bg-white/[0.07] hover:border-white/15 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
);

type Props = {
  query: string;
  selectedTypes: string[];
  selectedRarities: string[];
  selectedSeasons: string[];
  priceRange: [number, number];
  priceBounds: [number, number];
  showTrendingOnly: boolean;
  onQueryChange: (q: string) => void;
  onTypesChange: (t: string[]) => void;
  onRarityChange: (r: string[]) => void;
  onSeasonsChange: (s: string[]) => void;
  onPriceChange: (range: [number, number]) => void;
  onTrendingChange: (value: boolean) => void;
  onOpenFilters?: () => void;
  filterCount?: number;
};

function ChipLabel({
  icon,
  prefix,
  label,
}: {
  icon?: ReactNode;
  prefix?: string;
  label: string;
}) {
  return (
    <span className={cn(cellBase, "gap-1.5 px-2.5 text-[11px]")}>
      {icon}
      {prefix && <span className="text-white/50">{prefix}:</span>}
      <span className="font-medium text-white">{label}</span>
    </span>
  );
}

function RarityDot({ rarity }: { rarity: string }) {
  const isChroma = rarity.toUpperCase() === "CHROMA";
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={
        isChroma
          ? { backgroundImage: CHROMA_CONIC }
          : { backgroundColor: getRarityColor(rarity.toUpperCase()) }
      }
    />
  );
}

function TypeIcon({ type }: { type: string }) {
  const src = `/images/types/${type.toLowerCase()}.svg`;
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3 w-3 shrink-0 bg-white/70"
      style={{
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

function ChipGroup({
  onClear,
  clearLabel,
  children,
}: {
  onClear: () => void;
  clearLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full shrink-0 items-center gap-0.5 [&>*:first-child]:rounded-s-md [&>*:last-child]:rounded-e-md">
      {children}
      <button
        type="button"
        onClick={onClear}
        aria-label={clearLabel}
        title={clearLabel}
        className={cn(
          cellInteractive,
          "h-full px-2 text-white/50 hover:text-white",
        )}
      >
        <XIcon size={12} weight="bold" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function FilterBar({
  query,
  selectedTypes,
  selectedRarities,
  selectedSeasons,
  priceRange,
  priceBounds,
  showTrendingOnly,
  onQueryChange,
  onTypesChange,
  onRarityChange,
  onSeasonsChange,
  onPriceChange,
  onTrendingChange,
  onOpenFilters,
  filterCount = 0,
}: Props) {
  const tFilters = useTranslations("PAGES.VALUE_SHEET.FILTERS");

  const priceFilterActive =
    priceBounds[1] > priceBounds[0] &&
    (priceRange[0] > priceBounds[0] || priceRange[1] < priceBounds[1]);
  const showTypes = selectedTypes.length > 0;
  const showRarities = selectedRarities.length > 0;
  const showSeasons = selectedSeasons.length > 0;
  const showPrice = priceFilterActive;
  const hasChips =
    showTrendingOnly || showTypes || showRarities || showSeasons || showPrice;
  const dividerClass = "h-3.5 w-px shrink-0 self-center bg-white/10";

  // A separator sits after a group only when a later group is also visible.
  const sepAfterTrending =
    showTrendingOnly && (showTypes || showRarities || showSeasons || showPrice);
  const sepAfterTypes = showTypes && (showRarities || showSeasons || showPrice);
  const sepAfterRarities = showRarities && (showSeasons || showPrice);
  const sepAfterSeasons = showSeasons && showPrice;

  return (
    <div className="flex min-w-0 flex-col gap-1.5 xl:min-h-7">
      {onOpenFilters && (
        <div className="flex h-9 items-center gap-3 xl:hidden">
          <div className="group flex h-full min-w-0 flex-1 items-center gap-2 border-b border-white/10 transition-colors focus-within:border-accent/50">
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
            onClick={onOpenFilters}
            aria-label={tFilters("TRIGGER")}
            className="inline-flex h-full shrink-0 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] text-white/60 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <FunnelIcon size={14} />
            <span className="font-medium">{tFilters("TRIGGER")}</span>
            {filterCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                {filterCount}
              </span>
            )}
          </button>
        </div>
      )}

      {hasChips && (
        <ScrollShadow
          orientation="horizontal"
          hideScrollBar
          className="flex h-7 items-center gap-1"
        >
          {showTrendingOnly && (
            <ChipGroup
              onClear={() => onTrendingChange(false)}
              clearLabel={tFilters("TRENDING")}
            >
              <ChipLabel
                icon={<TrendUpIcon size={11} weight="bold" />}
                label={tFilters("TRENDING")}
              />
            </ChipGroup>
          )}
          {sepAfterTrending && (
            <Separator orientation="vertical" className={dividerClass} />
          )}
          {showTypes && (
            <ChipGroup
              onClear={() => onTypesChange([])}
              clearLabel={tFilters("TYPE")}
            >
              {selectedTypes.map((typeName) => (
                <ChipLabel
                  key={`type-${typeName}`}
                  icon={<TypeIcon type={typeName} />}
                  label={typeName}
                />
              ))}
            </ChipGroup>
          )}
          {sepAfterTypes && (
            <Separator orientation="vertical" className={dividerClass} />
          )}
          {showRarities && (
            <ChipGroup
              onClear={() => onRarityChange([])}
              clearLabel={tFilters("RARITY")}
            >
              {selectedRarities.map((rarity) => (
                <ChipLabel
                  key={`rarity-${rarity}`}
                  icon={<RarityDot rarity={rarity} />}
                  label={capitalize(rarity)}
                />
              ))}
            </ChipGroup>
          )}
          {sepAfterRarities && (
            <Separator orientation="vertical" className={dividerClass} />
          )}
          {showSeasons && (
            <ChipGroup
              onClear={() => onSeasonsChange([])}
              clearLabel={tFilters("SEASONAL")}
            >
              {selectedSeasons.map((season) => (
                <ChipLabel
                  key={`season-${season}`}
                  icon={<RarityDot rarity={season} />}
                  label={seasonName(season)}
                />
              ))}
            </ChipGroup>
          )}
          {sepAfterSeasons && (
            <Separator orientation="vertical" className={dividerClass} />
          )}
          {showPrice && (
            <ChipGroup
              onClear={() => onPriceChange(priceBounds)}
              clearLabel={tFilters("PRICE")}
            >
              <ChipLabel
                prefix={tFilters("PRICE")}
                label={`${formatPrice(priceRange[0])} – ${formatPrice(priceRange[1])}`}
              />
            </ChipGroup>
          )}
        </ScrollShadow>
      )}
    </div>
  );
}
