"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  ArrowLeftIcon,
  ArrowsLeftRightIcon,
  MagnifyingGlassIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import PriceHistoryCard from "@web/src/components/value-sheet/PriceHistoryCard";
import {
  formatValue,
  hexToRgba,
  itemSlug,
  rarityHex,
} from "@web/src/components/value-sheet/utils";
import { Link } from "@web/src/i18n/navigation";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";

type Props = {
  item: ItemDetailsQuantityResponseDto;
  similar: ItemDetailsQuantityResponseDto[];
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

export default function ItemDetailClient({ item, similar }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAIL_PAGE");
  const tDetails = useTranslations("PAGES.VALUE_SHEET.DETAILS");

  const rarityColor = rarityHex(item.rarity, false);
  const nameColor = item.chroma ? "#FE02D3" : rarityColor;
  const displayName = item.chroma
    ? `Chroma ${item.displayName}`
    : item.displayName;
  const demand = item.currentPrices?.demand ?? null;
  const demandKey = demandLabelKey(demand);

  return (
    <div className="px-4 md:px-8 sm:px-16 xl:px-56 2xl:px-72 pb-3 sm:pb-16 sm:pt-24!">
      <div className="flex items-center gap-2 mb-4">
        <Link
          href="/mm2-values"
          aria-label={t("BACK")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/8 bg-white/5 text-white/70 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeftIcon size={16} weight="bold" />
        </Link>
        <Link
          href="/mm2-values"
          className="group flex h-10 flex-1 items-center gap-2 rounded-xl border border-white/8 bg-white/5 px-3 text-sm text-white/50 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <MagnifyingGlassIcon size={16} />
          <span>{t("SEARCH_PLACEHOLDER")}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="flex flex-col gap-3 lg:col-span-2 min-w-0">
          <div className="relative overflow-hidden rounded-xl border border-white/8 bg-overlay">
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
              <div className="relative flex min-h-[280px] flex-col justify-between p-5 md:min-h-[420px]">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-60"
                  style={{
                    backgroundImage: DOT_PATTERN_BG,
                    backgroundSize: "18px 18px",
                  }}
                />
                <div
                  className="relative h-6 w-6 rounded-md shrink-0"
                  style={{
                    background: item.chroma
                      ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                      : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
                  }}
                />
                {item.image && (
                  <div className="relative mx-auto my-2 h-40 w-40 sm:h-56 sm:w-56 md:h-72 md:w-72">
                    <Image
                      fill
                      unoptimized
                      priority
                      alt={displayName}
                      className="object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
                      sizes="(min-width: 768px) 288px, (min-width: 640px) 224px, 160px"
                      src={item.image}
                    />
                  </div>
                )}
                <div className="relative">
                  <div className="text-xs uppercase tracking-wider text-white/50">
                    {item.type || "-"}
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                    <h1
                      className="text-lg sm:text-xl font-bold uppercase tracking-wide leading-tight"
                      style={{ color: nameColor }}
                    >
                      {displayName}
                    </h1>
                    <span className="text-[10px] uppercase tracking-wider text-white/40">
                      {t("MM2_VALUE_TAG")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="relative flex flex-col gap-4 border-white/8 p-5 md:border-s">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
                    {t("MARKET_PRICE")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <TrendUpIcon
                      size={18}
                      weight="fill"
                      className="text-yellow-400"
                    />
                    <span className="text-2xl font-bold text-white tabular-nums">
                      {formatValue(item.currentPrices?.marketPrice)}
                    </span>
                  </div>
                </div>

                <Link
                  href={{
                    pathname: "/trade-mm2",
                    query: { search: displayName },
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-yellow-400 px-3 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-yellow-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <ArrowsLeftRightIcon size={16} weight="bold" />
                  <span className="truncate">
                    {t("TRADE_FOR", { name: displayName })}
                  </span>
                </Link>

                <dl className="mt-auto flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                    <dt className="text-white/55">{t("CATEGORY")}</dt>
                    <dd className="font-medium text-white">
                      {item.type || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                    <dt className="text-white/55">{t("RARITY")}</dt>
                    <dd className="flex items-center gap-1.5 font-medium text-white">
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
                        : item.rarity || "-"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                    <dt className="text-white/55">{t("DEMAND")}</dt>
                    <dd className={cn("font-medium", demandTone(demand))}>
                      {t(`DEMAND_LEVELS.${demandKey}`)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>

          <PriceHistoryCard
            itemId={item.id}
            title={t("PRICE_HISTORY")}
            chartHeightClassName="h-60 sm:h-72"
          />
        </div>

        <div className="flex flex-col gap-3 min-w-0">
          <div className="rounded-xl border border-white/8 bg-overlay p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/60">
              {t("RECENT_TRADES")}
            </h2>
            <div className="mt-4 flex h-32 items-center justify-center text-xs text-white/50">
              {t("RECENT_TRADES_EMPTY")}
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-overlay p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/60">
              {t("SIMILAR_ITEMS")}
            </h2>
            {similar.length === 0 ? (
              <div className="mt-4 flex h-32 items-center justify-center text-xs text-white/50">
                {t("SIMILAR_ITEMS_EMPTY")}
              </div>
            ) : (
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {similar.map((s) => {
                  const sRarity = rarityHex(s.rarity, false);
                  const sName = s.chroma
                    ? `Chroma ${s.displayName}`
                    : s.displayName;
                  const sColor = s.chroma ? "#FE02D3" : sRarity;
                  const price = new Decimal(s.currentPrices?.marketPrice ?? 0);
                  return (
                    <li key={s.id}>
                      <Link
                        href={{
                          pathname: "/mm2-values/[slug]",
                          params: {
                            slug: itemSlug(s.displayName, s.chroma),
                          },
                        }}
                        className="group flex flex-col gap-1 rounded-lg border border-white/8 bg-white/2 p-2 transition-colors hover:border-white/15 hover:bg-white/[0.07]"
                      >
                        <div className="relative flex items-center justify-center">
                          <div
                            className="absolute left-1 top-1 h-3 w-3 rounded-sm"
                            style={{
                              background: s.chroma
                                ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                                : `linear-gradient(135deg, ${sRarity}, ${sRarity}dd)`,
                            }}
                          />
                          <div className="relative h-16 w-full">
                            {s.image ? (
                              <Image
                                fill
                                unoptimized
                                alt={sName}
                                sizes="120px"
                                className="object-contain"
                                src={s.image}
                              />
                            ) : (
                              <div className="grid h-full w-full place-items-center text-[10px] text-white/40">
                                N/A
                              </div>
                            )}
                          </div>
                        </div>
                        <div
                          className="truncate text-[10px] font-bold uppercase tracking-wide"
                          style={{ color: sColor }}
                          title={sName}
                        >
                          {sName}
                        </div>
                        <div className="flex items-center gap-1 text-xs font-semibold text-white tabular-nums">
                          <TrendUpIcon
                            size={11}
                            weight="fill"
                            className="text-yellow-400"
                          />
                          {price.toNumber().toLocaleString()}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
