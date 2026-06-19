"use client";

import type { ItemSupplyResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  ArrowCounterClockwiseIcon,
  ArrowDownIcon,
  ArrowUpIcon,
} from "@phosphor-icons/react";
import { CHROMA_CONIC } from "@web/src/components/trade/cards/utils/color";
import {
  hexToRgba,
  itemHrefSlug,
  rarityHex,
} from "@web/src/components/value-sheet/utils";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";

export type SortKey = "supply" | "holders" | "name";
export type SortDir = "asc" | "desc";

const SORT_DEFAULTS: Record<SortKey, SortDir> = {
  supply: "desc",
  holders: "desc",
  name: "asc",
};

type Props = {
  items: ItemSupplyResponseDto[];
  sort: SortKey;
  dir: SortDir;
  hasActiveFilters: boolean;
  onSortChange: (s: SortKey) => void;
  onDirChange: (d: SortDir) => void;
  onResetFilters: () => void;
};

function EmptyState({
  hasActiveFilters,
  onResetFilters,
}: {
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}) {
  const t = useTranslations("PAGES.ITEM_DATABASE.TABLE");
  const tFilters = useTranslations("PAGES.ITEM_DATABASE.FILTERS");
  return (
    <div className="flex min-h-[640px] w-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-5xl" aria-hidden="true">
        {hasActiveFilters ? "🔍" : "📦"}
      </div>
      <p className="max-w-sm text-sm font-medium text-white/70">
        {t(hasActiveFilters ? "EMPTY_FILTERED" : "EMPTY")}
      </p>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/8 bg-white/5 px-3.5 py-2 text-xs font-medium tracking-wide text-white/70 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowCounterClockwiseIcon size={13} />
          {tFilters("RESET")}
        </button>
      )}
    </div>
  );
}

const itemName = (item: ItemSupplyResponseDto) =>
  item.chroma ? `Chroma ${item.displayName}` : item.displayName;

export default function ItemDatabaseTable({
  items,
  sort,
  dir,
  hasActiveFilters,
  onSortChange,
  onDirChange,
  onResetFilters,
}: Props) {
  const t = useTranslations("PAGES.ITEM_DATABASE.TABLE");

  const handleSortClick = (key: SortKey) => {
    if (sort === key) {
      onDirChange(dir === "asc" ? "desc" : "asc");
    } else {
      onSortChange(key);
      onDirChange(SORT_DEFAULTS[key]);
    }
  };

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "supply", label: t("COL_SUPPLY") },
    { key: "holders", label: t("COL_HOLDERS") },
    { key: "name", label: t("COL_NAME") },
  ];

  const sortBar = (
    <div className="flex h-9 items-center gap-1 self-end rounded-lg border border-white/8 bg-white/5 p-0.5">
      {sortOptions.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          onClick={() => handleSortClick(key)}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs cursor-pointer transition-colors",
            sort === key
              ? "bg-white/10 font-medium text-white"
              : "text-white/60 hover:text-white/80",
          )}
        >
          {label}
        </button>
      ))}
      <div className="mx-0.5 h-4 w-px shrink-0 bg-white/10" />
      <button
        type="button"
        onClick={() => onDirChange(dir === "asc" ? "desc" : "asc")}
        aria-label={dir === "asc" ? "Ascending" : "Descending"}
        className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/[0.07] hover:text-white"
      >
        {dir === "asc" ? (
          <ArrowUpIcon size={14} weight="bold" />
        ) : (
          <ArrowDownIcon size={14} weight="bold" />
        )}
      </button>
    </div>
  );

  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {sortBar}
        <EmptyState
          hasActiveFilters={hasActiveFilters}
          onResetFilters={onResetFilters}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {sortBar}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-0.5 sm:grid-cols-[repeat(auto-fill,minmax(176px,1fr))]">
        {items.map((i) => {
          const color = rarityHex(i.rarity, i.chroma);
          const accent = i.chroma ? "#FE02D3" : color;
          return (
            <Link
              key={i.id}
              href={{
                pathname: "/item-database/[slug]",
                params: { slug: itemHrefSlug(i) },
              }}
              className="group flex flex-col overflow-hidden rounded-sm bg-surface transition-transform duration-200 ease-[cubic-bezier(0.25,1,0.5,1)] hover:-translate-y-0.5 motion-reduce:transition-none"
            >
              <div
                className="relative flex aspect-square flex-col overflow-hidden p-3"
                style={{
                  background: `radial-gradient(120% 88% at 50% 0%, ${hexToRgba(accent, i.chroma ? 0.26 : 0.32)}, transparent 72%), var(--overlay)`,
                }}
              >
                <div className="absolute inset-0 z-0">
                  {i.image ? (
                    <Image
                      fill
                      unoptimized
                      alt={i.displayName}
                      className="-translate-y-[6%] scale-[0.55] object-contain object-center drop-shadow-[0_8px_12px_rgba(0,0,0,0.55)]"
                      loading="lazy"
                      sizes="160px"
                      src={i.image}
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-xs text-white/40">
                      N/A
                    </div>
                  )}
                </div>
                <div className="relative z-10 flex">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-[3px]"
                      style={{
                        background: i.chroma ? CHROMA_CONIC : color,
                        boxShadow: `0 0 6px ${hexToRgba(accent, 0.35)}`,
                      }}
                    />
                    {i.chroma ? "Chroma" : i.rarity}
                  </span>
                </div>
                <div className="relative z-10 mt-auto">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-[-12px] bottom-[-12px] -z-10 h-[150%] bg-gradient-to-t from-[rgba(2,3,7,0.74)] from-30% to-transparent"
                  />
                  <div className="truncate text-[15px] font-bold leading-[1.1] tracking-[-0.01em] text-white">
                    {itemName(i)}
                  </div>
                  <div className="mt-[5px] flex items-baseline gap-3">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-white/50">
                      <span className="mr-[3px] font-bold tabular-nums text-white">
                        {i.circulatingSupply.toLocaleString()}
                      </span>
                      {t("COL_SUPPLY")}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-white/50">
                      <span className="mr-[3px] font-bold tabular-nums text-white">
                        {i.holderCount.toLocaleString()}
                      </span>
                      {t("COL_HOLDERS")}
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
