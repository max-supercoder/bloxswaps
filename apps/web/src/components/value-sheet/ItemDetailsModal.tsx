"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { Modal } from "@heroui/react";
import {
  ArrowRightIcon,
  TrendDownIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { useItemPricePrediction } from "@web/src/hooks/inventory/useItemPricePrediction";
import { usePrefetchItemTradeVolume } from "@web/src/hooks/inventory/useItemTradeVolume";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import ForecastBadge from "./ForecastBadge";
import PriceHistoryCard from "./PriceHistoryCard";
import {
  formatPercent,
  type RangeKey,
  usePriceMetrics,
} from "./usePriceMetrics";
import { itemHrefSlug, rarityHex } from "./utils";

type Props = {
  item: ItemDetailsQuantityResponseDto | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

// Rainbow conic gradient is the in-game visual identifier for Chroma items;
// it's a game concept, not brand color, so it sits outside the token system.
const CHROMA_GRADIENT =
  "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)";

function IdentityLabel({
  isChroma,
  rarity,
  chromaLabel,
}: {
  isChroma: boolean;
  rarity?: string;
  chromaLabel: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground/90">
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-sm ring-1 ring-inset ring-white/10"
        style={{
          background: isChroma ? CHROMA_GRADIENT : rarityHex(rarity, false),
        }}
      />
      {isChroma ? chromaLabel : rarity || "—"}
    </span>
  );
}

function TickerHero({
  item,
  range,
  isOpen,
}: {
  item: ItemDetailsQuantityResponseDto;
  range: RangeKey;
  isOpen: boolean;
}) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAILS");
  const {
    displayPrice,
    referencePrice,
    hasDelta,
    deltaPct,
    deltaDirection,
    isLoading,
  } = usePriceMetrics(
    item.id,
    range,
    item.currentPrices?.marketPrice,
    isOpen,
    [],
  );
  const { data: prediction } = useItemPricePrediction(item.id, isOpen);

  const rangeLabel = range === "ALL" ? t("ALL") : range;
  const priceText =
    displayPrice > 0 && Number.isFinite(displayPrice)
      ? displayPrice.toLocaleString()
      : "—";

  return (
    <div className="flex items-start gap-4">
      {item.image && (
        <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-surface/40 ring-1 ring-inset ring-border">
          <Image
            fill
            unoptimized
            alt={item.displayName}
            className="object-contain p-1.5"
            sizes="64px"
            src={item.image}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
        <div className="flex items-center gap-2">
          <IdentityLabel
            isChroma={!!item.chroma}
            rarity={item.rarity}
            chromaLabel={t("CHROMA")}
          />
          {item.type && (
            <>
              <span aria-hidden="true" className="text-muted/50">
                ·
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                {item.type}
              </span>
            </>
          )}
        </div>
        <h3 className="truncate text-xl font-semibold leading-tight text-foreground">
          {item.displayName}
        </h3>
        <ForecastBadge prediction={prediction} className="self-start" />
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1 pt-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
          {t("VALUE")}
        </span>
        <span
          className="text-[26px] font-semibold leading-none tabular-nums text-foreground"
          aria-live="polite"
        >
          {isLoading && displayPrice <= 0 ? "—" : priceText}
        </span>
        {hasDelta ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
            style={{
              color:
                deltaDirection === "up" ? "var(--success)" : "var(--danger)",
              background:
                deltaDirection === "up"
                  ? "color-mix(in oklab, var(--success) 14%, transparent)"
                  : "color-mix(in oklab, var(--danger) 14%, transparent)",
            }}
          >
            {deltaDirection === "up" ? (
              <TrendUpIcon size={12} weight="bold" />
            ) : (
              <TrendDownIcon size={12} weight="bold" />
            )}
            {formatPercent(deltaPct)}
            <span className="font-medium text-muted">· {rangeLabel}</span>
          </span>
        ) : (
          <span className="text-[11px] font-medium text-muted tabular-nums">
            {referencePrice > 0 ? t("DELTA_FLAT") : t("DELTA_UNAVAILABLE")}
            <span className="ms-1">· {rangeLabel}</span>
          </span>
        )}
      </div>
    </div>
  );
}

export default function ItemDetailsModal({
  item,
  isOpen,
  onOpenChange,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAILS");
  const [range, setRange] = useState<RangeKey>("ALL");

  // The modal opens for arbitrary items with no SSR series, so warm the volume
  // cache on open to keep the first VOLUME tab switch instant.
  const prefetchVolume = usePrefetchItemTradeVolume();
  useEffect(() => {
    if (isOpen && item) prefetchVolume(item.id);
  }, [isOpen, item, prefetchVolume]);

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="opaque"
        onOpenChange={onOpenChange}
      >
        <Modal.Container size="md" placement="center">
          <Modal.Dialog className="w-full max-w-md bg-overlay">
            <Modal.CloseTrigger className="bg-transparent text-muted/80 ring-1 ring-inset ring-border backdrop-blur-md hover:bg-surface/70 hover:text-foreground" />
            <Modal.Header>
              <Modal.Heading>{t("TITLE")}</Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-2 py-5">
              {item && (
                <>
                  <TickerHero item={item} range={range} isOpen={isOpen} />

                  <PriceHistoryCard
                    flush
                    itemId={item.id}
                    enabled={isOpen}
                    currentPrice={item.currentPrices?.marketPrice}
                    range={range}
                    onRangeChange={setRange}
                  />
                </>
              )}
            </Modal.Body>
            {item && (
              <Modal.Footer className="flex items-center justify-end py-5">
                <Link
                  href={{
                    pathname: "/mm2-values/[slug]",
                    params: { slug: itemHrefSlug(item) },
                  }}
                  className="group inline-flex items-center gap-2 rounded-lg bg-surface px-4 py-2.5 text-sm font-semibold text-foreground shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)] ring-1 ring-inset ring-border transition-all hover:-translate-y-px hover:bg-surface-secondary hover:ring-foreground/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {t("VIEW_MORE")}
                  <ArrowRightIcon
                    size={14}
                    weight="bold"
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </Modal.Footer>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
