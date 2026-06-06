"use client";

import type { GiveawayResponseDto } from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";

type ItemDetails = GiveawayResponseDto["items"][number]["itemDetails"];

interface Props {
  itemDetails?: ItemDetails;
  name: string;
  quantity?: number;
  extraCount?: number;
  variant?: "card" | "detail";
  className?: string;
}

export function GiveawayPrizeShowcase({
  itemDetails,
  name,
  quantity = 1,
  extraCount = 0,
  variant = "card",
  className,
}: Props) {
  const rarity = itemDetails?.rarity ?? "";
  const isDetail = variant === "detail";
  const marketPrice = itemDetails?.currentPrices?.marketPrice;
  const totalValue = marketPrice
    ? new Decimal(marketPrice).mul(quantity)
    : null;

  const rarityColor = getRarityColor(rarity);

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden",
        isDetail ? "aspect-[16/10]" : "aspect-3/2",
        className,
      )}
      style={{ background: getRarityGradient(rarity) }}
    >
      {!isDetail ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background: `radial-gradient(110% 76% at 50% 112%, color-mix(in oklch, ${rarityColor} 38%, transparent), transparent 62%)`,
          }}
        />
      ) : null}

      {rarity ? (
        isDetail ? (
          <span
            className="absolute start-3 top-2.5 z-10 text-[10px] font-bold uppercase tracking-wider"
            style={{ color: rarityColor }}
          >
            {rarity}
          </span>
        ) : (
          <span className="absolute start-3 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-border bg-overlay/70 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-foreground/[0.78] backdrop-blur-sm">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: rarityColor }}
            />
            {rarity}
          </span>
        )
      ) : null}

      {totalValue ? (
        isDetail ? (
          <span className="absolute end-3 top-2.5 z-10 inline-flex items-center gap-1 text-sm font-bold text-white">
            <CoinIcon className="h-3.5 w-3.5" />
            {abbreviatePrice(totalValue.toString())}
          </span>
        ) : (
          <span className="absolute end-3 top-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-border bg-default px-2.5 py-1 text-sm font-bold text-default-foreground">
            <CoinIcon className="h-3.5 w-3.5" />
            {abbreviatePrice(totalValue.toString())}
          </span>
        )
      ) : null}

      <div
        className={cn(
          "absolute",
          isDetail
            ? "inset-x-0 bottom-16 top-6"
            : "z-1 inset-x-4 bottom-4 top-8 drop-shadow-[0_8px_16px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.07]",
        )}
      >
        <Image
          alt={itemDetails?.displayName ?? name}
          className="object-contain"
          fill
          quality={75}
          sizes={
            isDetail
              ? "(max-width: 768px) 90vw, 560px"
              : "(max-width: 768px) 50vw, 360px"
          }
          src={itemDetails?.image || fallbackImage}
        />
      </div>

      {!isDetail ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 start-0 z-2 w-1/3 translate-x-[-130%] bg-linear-to-r from-transparent via-white/15 to-transparent opacity-0 group-hover:opacity-100 motion-safe:group-hover:animate-giveaway-sheen"
        />
      ) : null}

      {isDetail ? (
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/35 to-transparent px-4 pb-3 pt-10 text-center">
          <p className="truncate text-lg font-bold uppercase tracking-wide text-white">
            {name}
            {quantity > 1 ? (
              <span className="font-semibold text-white/50"> ×{quantity}</span>
            ) : null}
          </p>
          {extraCount > 0 ? (
            <p className="text-[11px] font-medium text-white/60">
              +{extraCount} more {extraCount === 1 ? "prize" : "prizes"}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
