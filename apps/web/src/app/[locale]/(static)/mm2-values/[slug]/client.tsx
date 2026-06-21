"use client";

import type {
  ItemDetailsQuantityResponseDto,
  ItemHoldersResponseDto,
  PriceHistoryPointResponseDto,
  PricePredictionResponseDto,
  TradeVolumePointResponseDto,
} from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import { ArrowsLeftRightIcon, LinkIcon } from "@phosphor-icons/react";
import ItemHoldersSection from "@web/src/components/item/ItemHoldersSection";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import ForecastBadge from "@web/src/components/value-sheet/ForecastBadge";
import ItemSearchBar from "@web/src/components/value-sheet/ItemSearchBar";
import PriceHistoryCard from "@web/src/components/value-sheet/PriceHistoryCard";
import {
  formatPercent,
  usePriceMetrics,
} from "@web/src/components/value-sheet/usePriceMetrics";
import {
  formatValue,
  hexToRgba,
  rarityHex,
} from "@web/src/components/value-sheet/utils";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import ItemCard from "../_components/ItemCard";

type Props = {
  item: ItemDetailsQuantityResponseDto;
  similar: ItemDetailsQuantityResponseDto[];
  allItems: ItemDetailsQuantityResponseDto[];
  priceHistory: PriceHistoryPointResponseDto[];
  initialHolders?: ItemHoldersResponseDto;
  tradeVolume: TradeVolumePointResponseDto[];
  prediction: PricePredictionResponseDto | null;
  breadcrumbs?: ReactNode;
};

const DOT_PATTERN_BG =
  "radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px)";

function demandLabelKey(demand?: number | null) {
  if (typeof demand !== "number" || Number.isNaN(demand)) return "NONE";
  if (demand < 3) return "LOW";
  if (demand < 6) return "MEDIUM";
  if (demand < 8) return "HIGH";
  return "VERY_HIGH";
}

function demandTone(demand?: number | null) {
  if (typeof demand !== "number" || Number.isNaN(demand))
    return "text-white/50";
  if (demand < 3) return "text-white/60";
  if (demand < 6) return "text-yellow-300";
  if (demand < 8) return "text-orange-300";
  return "text-red-400";
}

export default function ItemDetailClient({
  item,
  similar,
  allItems,
  priceHistory,
  initialHolders,
  tradeVolume,
  prediction,
  breadcrumbs,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAIL_PAGE");
  const tDetails = useTranslations("PAGES.VALUE_SHEET.DETAILS");

  const rarityColor = rarityHex(item.rarity, false);
  const nameColor = item.chroma ? "#FE02D3" : rarityColor;
  const displayName = item.chroma
    ? `Chroma ${item.displayName}`
    : item.displayName;
  const demand = item.currentPrices?.demand ?? null;
  const demandKey = demandLabelKey(demand);

  const { hasDelta, deltaPct, deltaDirection, stats } = usePriceMetrics(
    item.id,
    "ALL",
    item.currentPrices?.marketPrice,
    true,
    priceHistory,
  );
  const hasRange = stats.low > 0 && stats.high >= stats.low;

  const [copied, setCopied] = useState(false);
  function copyLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="px-4 md:px-8 sm:px-16 xl:px-56 2xl:px-72 pb-3 sm:pb-16 sm:pt-24!">
      {breadcrumbs}
      <div className="mb-4">
        <ItemSearchBar items={allItems} />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="relative overflow-hidden rounded-xl border border-white/8 bg-overlay min-w-0 lg:col-span-2 lg:row-start-1">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-40"
            style={{
              background: `radial-gradient(circle at 30% 40%, ${hexToRgba(
                nameColor,
                0.25,
              )}, transparent 60%)`,
            }}
          />
          <div className="relative grid grid-cols-1 md:grid-cols-[1fr_minmax(0,260px)]">
            <div className="relative flex min-h-60 flex-col gap-4 p-5 md:min-h-80">
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-60"
                style={{
                  backgroundImage: DOT_PATTERN_BG,
                  backgroundSize: "18px 18px",
                }}
              />

              <div className="relative flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="size-7 shrink-0 rounded-md"
                  style={{
                    background: item.chroma
                      ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                      : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[10px] font-semibold uppercase tracking-[0.12em] leading-none"
                    style={{ color: nameColor }}
                  >
                    {item.type || "-"}
                  </div>
                  <h1 className="mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight leading-[1.1] text-white">
                    {displayName}
                  </h1>
                </div>
              </div>

              {item.image && (
                <div className="relative flex flex-1 items-center justify-center">
                  <div className="relative h-32 w-32 sm:h-40 sm:w-40 md:h-44 md:w-44">
                    <Image
                      fill
                      unoptimized
                      priority
                      alt={displayName}
                      className="object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
                      sizes="(min-width: 768px) 176px, (min-width: 640px) 160px, 128px"
                      src={item.image}
                    />
                  </div>
                </div>
              )}

              {hasRange && (
                <div className="relative -mx-5 -mb-5 mt-auto grid grid-cols-2 border-t border-white/8 text-center">
                  <div className="flex flex-col gap-1 px-5 py-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-widest text-white/55">
                      {tDetails("LOWEST_VALUE")}
                    </div>
                    <div className="text-sm font-semibold leading-none tabular-nums text-white">
                      {stats.low.toLocaleString()}
                    </div>
                  </div>
                  <div className="relative flex flex-col gap-1 px-5 py-2.5 text-center">
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2 inset-s-0 w-px"
                      style={{
                        background:
                          "linear-gradient(to bottom, transparent, var(--separator) 18%, var(--separator) 82%, transparent)",
                      }}
                    />
                    <div className="text-[10px] font-semibold uppercase tracking-widest text-white/55">
                      {tDetails("HIGHEST_VALUE")}
                    </div>
                    <div className="text-sm font-semibold leading-none tabular-nums text-white">
                      {stats.high.toLocaleString()}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="relative flex flex-col gap-4 border-white/8 p-5 md:border-s">
              <div className="flex flex-col gap-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                  {t("MARKET_VALUE")}
                  <CoinIcon className="w-3 h-3" />
                </span>
                <div className="flex items-baseline gap-2.5 flex-nowrap">
                  <span className="text-4xl font-bold text-white tabular-nums leading-none">
                    {formatValue(item.currentPrices?.marketPrice)}
                  </span>
                  {hasDelta && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                        deltaDirection === "up"
                          ? "bg-success/15 text-success"
                          : "bg-danger/15 text-danger",
                      )}
                    >
                      <ArrowsLeftRightIcon
                        size={11}
                        weight="bold"
                        className={cn(
                          deltaDirection === "up"
                            ? "rotate-[225deg]"
                            : "rotate-45",
                        )}
                      />
                      {formatPercent(deltaPct)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  href={{
                    pathname: "/trade-mm2",
                    query: { search: item.displayName },
                  }}
                  rel="nofollow"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-danger px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-danger/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ArrowsLeftRightIcon size={16} weight="bold" />
                  <span className="truncate">
                    {t("TRADE_FOR", { name: displayName })}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent cursor-pointer"
                >
                  <LinkIcon size={14} weight="bold" />
                  <span>{copied ? t("LINK_COPIED") : t("COPY_LINK")}</span>
                </button>
              </div>

              <div className="mt-auto flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                  <dt className="text-white/55">{t("CATEGORY")}</dt>
                  <dd className="font-medium text-white">
                    {item.type ? (
                      item.type.toLowerCase() === "misc" ? (
                        item.type
                      ) : (
                        <Link
                          href={
                            `/mm2-values/${item.type.toLowerCase()}` as never
                          }
                          className="hover:text-accent transition-colors"
                        >
                          {item.type}
                        </Link>
                      )
                    ) : (
                      "-"
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                  <dt className="text-white/55">{t("RARITY")}</dt>
                  <dd className="font-medium text-white">
                    {item.chroma || item.rarity ? (
                      <Link
                        href={
                          `/mm2-values/${item.chroma ? "chroma" : item.rarity?.toLowerCase()}` as never
                        }
                        className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-[3px]"
                          style={{
                            background: item.chroma
                              ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                              : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
                          }}
                        />
                        {item.chroma
                          ? tDetails("CHROMA_NAME", { name: "" }).trim() ||
                            "Chroma"
                          : item.rarity}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                  <dt className="text-white/55">{t("DEMAND")}</dt>
                  <dd className={cn("font-medium", demandTone(demand))}>
                    {t(`DEMAND_LEVELS.${demandKey}`)}
                  </dd>
                </div>
                {prediction && (
                  <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                    <dt className="text-white/55">{tDetails("FORECAST")}</dt>
                    <dd>
                      <ForecastBadge prediction={prediction} />
                    </dd>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-start-3 lg:row-start-1 lg:relative">
          <div className="flex flex-col rounded-xl border border-white/8 bg-overlay p-4 lg:absolute lg:inset-0">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/60">
              {t("SIMILAR_ITEMS")}
            </h2>
            {similar.length === 0 ? (
              <div className="mt-4 flex flex-1 items-center justify-center text-xs text-white/50">
                {t("SIMILAR_ITEMS_EMPTY")}
              </div>
            ) : (
              <ul className="mt-3 grid grid-cols-3 gap-1 md:grid-cols-6 lg:grid-cols-3 lg:flex-1 lg:auto-rows-fr lg:[&_a]:aspect-auto lg:[&_a]:h-full">
                {similar.map((s) => (
                  <li key={s.id}>
                    <ItemCard item={s} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="min-w-0 lg:col-start-3 lg:row-start-2 lg:relative">
          <ItemHoldersSection
            itemId={item.id}
            initialHolders={initialHolders}
          />
        </div>

        <div className="min-w-0 lg:col-span-2 lg:row-start-2">
          <PriceHistoryCard
            itemId={item.id}
            title={t("VALUE_HISTORY")}
            chartHeightClassName="h-60 sm:h-72"
            currentPrice={item.currentPrices?.marketPrice}
            hideStats
            priceHistory={priceHistory}
            tradeVolume={tradeVolume}
          />
        </div>
      </div>
    </div>
  );
}
