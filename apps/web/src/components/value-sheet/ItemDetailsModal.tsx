"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { Modal } from "@heroui/react";
import { ArrowRightIcon, TrendUpIcon } from "@phosphor-icons/react";
import { Link } from "@web/src/i18n/navigation";
import Image from "next/image";
import { useTranslations } from "next-intl";
import PriceHistoryCard from "./PriceHistoryCard";
import { formatValue, hexToRgba, itemSlug, rarityHex } from "./utils";

type Props = {
  item: ItemDetailsQuantityResponseDto | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export default function ItemDetailsModal({
  item,
  isOpen,
  onOpenChange,
}: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAILS");

  const rarityColor = item ? rarityHex(item.rarity, false) : "#A9A9A9";
  const nameColor = item?.chroma ? "#FE02D3" : rarityColor;

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={onOpenChange}
      >
        <Modal.Container size="md" placement="center">
          <Modal.Dialog className="w-full max-w-md border border-white/8 bg-overlay">
            <Modal.CloseTrigger />
            <Modal.Header className="px-5 pt-5 pb-2">
              <Modal.Heading className="text-xs font-semibold uppercase tracking-wider text-white/60">
                {t("TITLE")}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-3 px-5 pb-5">
              {item && (
                <>
                  <div className="relative overflow-hidden rounded-xl border border-white/8 bg-linear-to-br from-white/4 to-transparent px-4 py-4">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 opacity-30"
                      style={{
                        background: `radial-gradient(circle at 100% 0%, ${hexToRgba(
                          nameColor,
                          0.25,
                        )}, transparent 60%)`,
                      }}
                    />
                    <div className="relative flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-1 min-w-0">
                        <div
                          className="h-6 w-6 rounded-md shrink-0"
                          style={{
                            background: item.chroma
                              ? "conic-gradient(from 0deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0, #D90000)"
                              : `linear-gradient(135deg, ${rarityColor}, ${rarityColor}dd)`,
                          }}
                        />
                        <div className="text-xs text-white/60 mt-1">
                          {item.type || "-"}
                        </div>
                        <div
                          className="text-base font-bold uppercase tracking-wide leading-tight truncate"
                          style={{ color: nameColor }}
                        >
                          {item.chroma
                            ? t("CHROMA_NAME", { name: item.displayName })
                            : item.displayName}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <TrendUpIcon
                            size={14}
                            className="text-yellow-400"
                            weight="fill"
                          />
                          <span className="text-base font-semibold text-white tabular-nums">
                            {formatValue(item.currentPrices.marketPrice)}
                          </span>
                        </div>
                      </div>
                      {item.image && (
                        <div className="relative h-20 w-20 shrink-0">
                          <Image
                            fill
                            unoptimized
                            alt={item.displayName}
                            className="object-contain"
                            sizes="80px"
                            src={item.image}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <PriceHistoryCard
                    itemId={item.id}
                    enabled={isOpen}
                    currentPrice={item.currentPrices?.marketPrice}
                  />

                  <Link
                    href={{
                      pathname: "/mm2-values/[slug]",
                      params: { slug: itemSlug(item.displayName, item.chroma) },
                    }}
                    className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/8 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition-colors hover:border-white/15 hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {t("VIEW_MORE")}
                    <ArrowRightIcon size={14} weight="bold" />
                  </Link>
                </>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
