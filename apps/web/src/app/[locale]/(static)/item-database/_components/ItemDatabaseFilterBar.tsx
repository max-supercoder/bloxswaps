"use client";

import { cn, ScrollShadow, Separator } from "@heroui/react";
import { FunnelIcon, MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import {
  CHROMA_CONIC,
  getRarityColor,
} from "@web/src/components/trade/cards/utils/color";
import { maskImageStyle } from "@web/src/utils/maskStyle";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

const capitalize = (s: string) =>
  s.length === 0 ? s : s[0]?.toUpperCase() + s.slice(1).toLowerCase();

const cellBase = "";
const cellInteractive = cn(cellBase, "");

type Props = {
  query: string;
  selectedTypes: string[];
  selectedRarities: string[];
  filterCount: number;
  onQueryChange: (q: string) => void;
  onTypesChange: (t: string[]) => void;
  onRarityChange: (r: string[]) => void;
  onOpenFilters: () => void;
};

function ChipLabel({ icon, label }: { icon?: ReactNode; label: string }) {
  return (
    <span
      className={
        "inline-flex h-full gap-1.5 px-2.5 text-[11px] shrink-0 items-center bg-white/5 border border-white/8 transition-colors hover:bg-white/[0.07] hover:border-white/15 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      }
    >
      {icon}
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
      style={maskImageStyle(src)}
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
  children: ReactNode;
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

export default function ItemDatabaseFilterBar({
  query,
  selectedTypes,
  selectedRarities,
  filterCount,
  onQueryChange,
  onTypesChange,
  onRarityChange,
  onOpenFilters,
}: Props) {
  const tFilters = useTranslations("PAGES.ITEM_DATABASE.FILTERS");

  const showTypes = selectedTypes.length > 0;
  const showRarities = selectedRarities.length > 0;
  const hasChips = showTypes || showRarities;
  const dividerClass = "h-3.5 w-px shrink-0 self-center bg-white/10";

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5",
        // On xl the search lives in the sidebar, so the bar only holds chips —
        // collapse it (and its layout gap) when there are none.
        hasChips ? "xl:min-h-7" : "xl:hidden",
      )}
    >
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
            className="min-w-0 flex-1 bg-transparent py-1 text-[13px] text-white outline-none placeholder:text-white/40"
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

      {hasChips && (
        <ScrollShadow
          orientation="horizontal"
          hideScrollBar
          className="flex h-7 items-center gap-1"
        >
          {showTypes && (
            <ChipGroup
              onClear={() => onTypesChange([])}
              clearLabel={tFilters("CLEAR", { filter: tFilters("TYPE") })}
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
          {showTypes && showRarities && (
            <Separator orientation="vertical" className={dividerClass} />
          )}
          {showRarities && (
            <ChipGroup
              onClear={() => onRarityChange([])}
              clearLabel={tFilters("CLEAR", { filter: tFilters("RARITY") })}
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
        </ScrollShadow>
      )}
    </div>
  );
}
