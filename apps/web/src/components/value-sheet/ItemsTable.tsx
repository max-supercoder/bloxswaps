"use client";

import type { ValueSheetItemResponseDto } from "@bloxswaps/dto";
import { cn, Table } from "@heroui/react";
import {
  ArrowCounterClockwiseIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  TrendDownIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import type {
  SortDir,
  SortKey,
} from "@web/src/components/value-sheet/SidebarFilters";
import { useDeviceType } from "@web/src/hooks/util/useDeviceType";
import { Link } from "@web/src/i18n/navigation";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import ItemDetailsModal from "./ItemDetailsModal";
import { formatPercent } from "./usePriceMetrics";
import { formatValue, hexToRgba, itemHrefSlug, rarityHex } from "./utils";

type Props = {
  items: ValueSheetItemResponseDto[];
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
  const t = useTranslations("PAGES.VALUE_SHEET.TABLE");
  const tFilters = useTranslations("PAGES.VALUE_SHEET.FILTERS");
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

const SORT_DEFAULTS: Record<SortKey, SortDir> = {
  market: "desc",
  demand: "desc",
  supply: "desc",
  name: "asc",
  change: "desc",
};

// Maps a 0-9 demand score to a traffic-light color for the mobile meta dot
function demandColor(demand: number) {
  if (demand >= 7) return "var(--success)";
  if (demand >= 4) return "#f5a524";
  return "var(--danger)";
}

// Renders the 24h market-price delta: absolute change on top
function PriceDelta({
  change,
  marketPrice,
  compact,
}: {
  change: ValueSheetItemResponseDto["priceChange24h"];
  marketPrice:
    | ValueSheetItemResponseDto["currentPrices"]["marketPrice"]
    | undefined;
  compact?: boolean;
}) {
  const t = useTranslations("PAGES.VALUE_SHEET.TABLE");

  if (change === null || change === undefined) {
    return (
      <span className="text-[11px] font-medium text-white/30">
        {t("CHANGE_NEW")}
      </span>
    );
  }

  const delta = new Decimal(change);
  const isUp = delta.gt(0);
  const isDown = delta.lt(0);
  const color = isUp
    ? "var(--success)"
    : isDown
      ? "var(--danger)"
      : "rgba(255,255,255,0.45)";
  const signed = `${isDown ? "-" : "+"}${formatValue(delta.abs())}`;

  const current = new Decimal(marketPrice ?? 0);
  const prev = current.minus(delta);
  const pct = prev.gt(0) ? delta.div(prev).times(100).toNumber() : null;

  return (
    <span
      className={cn(
        "inline-flex tabular-nums",
        compact
          ? "items-center gap-1 text-xs font-medium"
          : "flex-col items-center leading-tight",
      )}
      style={{ color }}
    >
      <span className="inline-flex items-center gap-0.5 font-semibold">
        {isUp && <TrendUpIcon size={11} weight="bold" />}
        {isDown && <TrendDownIcon size={11} weight="bold" />}
        {signed}
      </span>
      {!compact && pct !== null && (
        <span className="text-[10px] font-medium opacity-80">
          {formatPercent(pct)}
        </span>
      )}
    </span>
  );
}

function SortIndicator({ active, dir }: { active: boolean; dir: SortDir }) {
  return (
    <svg
      aria-hidden="true"
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      className={cn(
        "transition-opacity",
        active ? "text-white opacity-100" : "text-white/30 opacity-60",
      )}
    >
      <path
        d="M3 4l2-2 2 2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={!active || dir === "asc" ? 1 : 0.25}
      />
      <path
        d="M3 6l2 2 2-2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={!active || dir === "desc" ? 1 : 0.25}
      />
    </svg>
  );
}

export default function ItemsTable({
  items,
  sort,
  dir,
  hasActiveFilters,
  onSortChange,
  onDirChange,
  onResetFilters,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.TABLE");
  const device = useDeviceType();
  const isMobile = device === "mobile";
  const [activeItem, setActiveItem] =
    useState<ValueSheetItemResponseDto | null>(null);

  const openItem = (item: ValueSheetItemResponseDto) => setActiveItem(item);

  const handleSortClick = (key: SortKey) => {
    if (sort === key) {
      onDirChange(dir === "asc" ? "desc" : "asc");
    } else {
      onSortChange(key);
      onDirChange(SORT_DEFAULTS[key]);
    }
  };

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "market", label: t("COL_MARKET") },
    { key: "change", label: t("COL_CHANGE_SHORT") },
    { key: "demand", label: t("COL_DEMAND") },
    { key: "supply", label: t("COL_SUPPLY") },
    { key: "name", label: t("COL_NAME") },
  ];

  const headerButton = (key: SortKey, label: string, center?: boolean) => (
    <button
      type="button"
      onClick={() => handleSortClick(key)}
      className={cn(
        "inline-flex items-center gap-1.5 uppercase tracking-wider cursor-pointer transition-colors -mx-1 px-1",
        center && "w-full justify-center",
        sort === key ? "text-white" : "hover:text-white/80",
      )}
    >
      {label}
      <SortIndicator active={sort === key} dir={dir} />
    </button>
  );

  return (
    <>
      {isMobile ? (
        <div className="flex flex-col gap-2">
          <div className="flex h-9 items-center gap-1 overflow-x-auto rounded-lg border border-white/8 bg-white/5 p-1 scrollbar-none">
            {sortOptions.map(({ key, label }) => {
              const active = sort === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSortClick(key)}
                  aria-pressed={active}
                  className={cn(
                    "flex h-full min-w-fit flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2.5 text-xs cursor-pointer transition-colors",
                    active
                      ? "bg-white/10 font-medium text-white"
                      : "text-white/55 hover:text-white/80",
                  )}
                >
                  {label}
                  {active &&
                    (dir === "asc" ? (
                      <ArrowUpIcon
                        size={11}
                        weight="bold"
                        className="shrink-0 text-white/70"
                      />
                    ) : (
                      <ArrowDownIcon
                        size={11}
                        weight="bold"
                        className="shrink-0 text-white/70"
                      />
                    ))}
                </button>
              );
            })}
          </div>

          <div className="rounded-md overflow-hidden">
            {items.length === 0 ? (
              <EmptyState
                hasActiveFilters={hasActiveFilters}
                onResetFilters={onResetFilters}
              />
            ) : (
              <ul className="divide-y divide-white/10">
                {items.map((i) => {
                  const rarityColor = rarityHex(i.rarity, false);
                  const demand = i.currentPrices?.demand;
                  const hasDemand =
                    typeof demand === "number" && !Number.isNaN(demand);
                  return (
                    <li key={i.id} className="relative">
                      <div className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left cursor-pointer transition-colors hover:bg-white/3 active:bg-white/5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="shrink-0 rounded-l-none pl-px flex items-center justify-center"
                            style={{
                              background: i.chroma
                                ? "linear-gradient(45deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)"
                                : hexToRgba(rarityColor, 0.7),
                            }}
                            title={i.chroma ? "Chroma" : i.rarity || "Common"}
                          >
                            <div className="bg-black/90 rounded-l-none pl-px shrink-0">
                              <div className="h-11 w-11 relative overflow-hidden rounded-l-none shrink">
                                {i.image ? (
                                  <Image
                                    fill
                                    unoptimized
                                    alt={i.displayName}
                                    className="object-cover shrink"
                                    loading="lazy"
                                    sizes="44px"
                                    src={i.image}
                                  />
                                ) : (
                                  <div className="h-full w-full grid place-items-center text-white/40 text-[10px]">
                                    N/A
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="min-w-0 flex flex-col gap-1">
                            <Link
                              href={{
                                pathname: "/mm2-values/[slug]",
                                params: { slug: itemHrefSlug(i) },
                              }}
                              onClick={(e) => {
                                if (e.metaKey || e.ctrlKey || e.shiftKey)
                                  return;
                                e.preventDefault();
                                openItem(i);
                              }}
                              className="text-white text-sm font-medium leading-snug line-clamp-2 after:absolute after:inset-0 after:z-20"
                            >
                              {i.chroma
                                ? `Chroma ${i.displayName}`
                                : i.displayName}
                            </Link>
                            <div className="flex items-center gap-2 text-[11px] leading-none tabular-nums">
                              <span className="text-white/50 truncate">
                                {i.type || "-"}
                              </span>
                              <span className="h-2.5 w-px shrink-0 bg-white/10" />
                              <span className="inline-flex shrink-0 items-center gap-1">
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{
                                    background:
                                      typeof demand === "number"
                                        ? demandColor(demand)
                                        : "rgba(255,255,255,0.2)",
                                  }}
                                />
                                <span className="text-white/60">
                                  {t("COL_DEMAND")} {hasDemand ? demand : "-"}
                                </span>
                              </span>
                              <span className="shrink-0 text-white/40">
                                {t("COL_SUPPLY")}{" "}
                                {i.circulatingSupply.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-0.5">
                          <span className="text-white text-sm font-semibold tabular-nums">
                            {formatValue(i.currentPrices?.marketPrice)}
                          </span>
                          <PriceDelta
                            compact
                            change={i.priceChange24h}
                            marketPrice={i.currentPrices?.marketPrice}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="w-full rounded-xl">
          <EmptyState
            hasActiveFilters={hasActiveFilters}
            onResetFilters={onResetFilters}
          />
        </div>
      ) : (
        <div className="w-full rounded-xl overflow-clip">
          <Table className="w-full" variant="secondary">
            <Table.ScrollContainer>
              <Table.Content
                aria-label="Item values table"
                className="min-w-[760px] w-full table-fixed"
              >
                <Table.Header>
                  <Table.Column
                    id="item"
                    className="w-16 bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-white/50 py-2"
                  >
                    {t("COL_ITEM")}
                  </Table.Column>
                  <Table.Column
                    id="name"
                    isRowHeader
                    className="bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-white/50 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortClick("name")}
                      className={cn(
                        "inline-flex items-center gap-1.5 uppercase tracking-wider cursor-pointer transition-colors -mx-1 px-1",
                        sort === "name" ? "text-white" : "hover:text-white/80",
                      )}
                    >
                      {t("COL_NAME")}
                      <SortIndicator active={sort === "name"} dir={dir} />
                    </button>
                  </Table.Column>
                  <Table.Column
                    id="rarity"
                    className="hidden w-40 bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-white/50 lg:table-cell py-2"
                  >
                    {t("COL_RARITY")}
                  </Table.Column>
                  <Table.Column
                    id="supply"
                    className="w-28 bg-white/5 text-center text-[11px] font-semibold uppercase tracking-wider text-white/50 py-2"
                  >
                    {headerButton("supply", t("COL_SUPPLY"), true)}
                  </Table.Column>
                  <Table.Column
                    id="demand"
                    className="w-28 bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-white/50 py-2"
                  >
                    {headerButton("demand", t("COL_DEMAND"), true)}
                  </Table.Column>
                  <Table.Column
                    id="market"
                    className="w-32 bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-white/50 py-2"
                  >
                    {headerButton("market", t("COL_MARKET"), true)}
                  </Table.Column>
                  <Table.Column
                    id="change"
                    className="w-28 bg-white/5 text-[11px] font-semibold uppercase tracking-wider text-white/50 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleSortClick("change")}
                      className={cn(
                        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap uppercase tracking-wider cursor-pointer transition-colors w-full -mx-1 px-1",
                        sort === "change"
                          ? "text-white"
                          : "hover:text-white/80",
                      )}
                    >
                      {t("COL_CHANGE")}
                      <SortIndicator active={sort === "change"} dir={dir} />
                    </button>
                  </Table.Column>
                </Table.Header>
                <Table.Body>
                  {items.map((i) => {
                    const color = rarityHex(i.rarity, i.chroma);
                    const demand = i.currentPrices?.demand;
                    const hasDemand =
                      typeof demand === "number" && !Number.isNaN(demand);
                    return (
                      <Table.Row
                        key={i.id}
                        id={i.id}
                        className="hover:bg-white/3 cursor-pointer"
                        onAction={() => openItem(i)}
                      >
                        <Table.Cell className="py-2">
                          <div className="relative h-11 w-11 overflow-hidden rounded-md bg-white/5">
                            {i.image ? (
                              <Image
                                fill
                                alt={i.displayName}
                                className="object-cover"
                                sizes="44px"
                                src={i.image}
                              />
                            ) : (
                              <div className="grid h-full w-full place-items-center text-[10px] text-white/40">
                                N/A
                              </div>
                            )}
                          </div>
                        </Table.Cell>
                        <Table.Cell className="py-2 shadow-none">
                          <div className="flex flex-col leading-tight">
                            <Link
                              href={{
                                pathname: "/mm2-values/[slug]",
                                params: {
                                  slug: itemHrefSlug(i),
                                },
                              }}
                              onClick={(e) => {
                                if (e.metaKey || e.ctrlKey || e.shiftKey)
                                  return;
                                e.preventDefault();
                                openItem(i);
                              }}
                              className="text-sm font-medium text-white"
                            >
                              {i.chroma
                                ? `Chroma ${i.displayName}`
                                : i.displayName}
                            </Link>
                            <span className="text-[11px] text-white/50">
                              {i.type || "-"}
                            </span>
                          </div>
                        </Table.Cell>
                        <Table.Cell className="hidden lg:table-cell py-2">
                          <Link
                            href={{
                              pathname: "/mm2-values/[slug]",
                              params: {
                                slug: i.chroma
                                  ? "chroma"
                                  : (i.rarity || "").toLowerCase(),
                              },
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            className="group/rarity inline-flex items-center gap-2"
                          >
                            <span
                              aria-hidden="true"
                              className="h-2 w-2 shrink-0 rounded-[3px]"
                              style={{
                                background: i.chroma
                                  ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                                  : `linear-gradient(135deg, ${color}, ${color}dd)`,
                                boxShadow: i.chroma
                                  ? "0 0 6px rgba(254,2,211,0.3)"
                                  : `0 0 6px ${hexToRgba(color, 0.25)}`,
                              }}
                            />
                            <span className="text-xs text-white/70 transition-colors group-hover/rarity:text-white">
                              {i.chroma ? "CHROMA" : i.rarity}
                            </span>
                          </Link>
                        </Table.Cell>
                        <Table.Cell className="text-center py-2">
                          <span className="text-sm text-white/80 tabular-nums">
                            {i.circulatingSupply.toLocaleString()}
                          </span>
                        </Table.Cell>
                        <Table.Cell className="text-center py-2">
                          <span className="text-sm text-white/80 tabular-nums">
                            {hasDemand ? demand : "-"}
                          </span>
                        </Table.Cell>
                        <Table.Cell className="text-center py-2">
                          <span className="text-sm font-semibold text-white tabular-nums">
                            {formatValue(i.currentPrices?.marketPrice)}
                          </span>
                        </Table.Cell>
                        <Table.Cell className="text-center py-2">
                          <PriceDelta
                            change={i.priceChange24h}
                            marketPrice={i.currentPrices?.marketPrice}
                          />
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </div>
      )}
      <ItemDetailsModal
        item={activeItem}
        isOpen={activeItem !== null}
        onOpenChange={(open) => {
          if (!open) setActiveItem(null);
        }}
      />
    </>
  );
}
