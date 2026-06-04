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

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden",
        isDetail ? "aspect-[16/10]" : "aspect-3/2",
        className,
      )}
      style={{ background: getRarityGradient(rarity) }}
    >
      {rarity ? (
        <span
          className="absolute left-3 top-2.5 z-10 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: getRarityColor(rarity) }}
        >
          {rarity}
        </span>
      ) : null}

      {totalValue ? (
        <span className="absolute right-3 top-2.5 z-10 inline-flex items-center gap-1 text-sm font-bold text-white">
          <CoinIcon className="h-3.5 w-3.5" />
          {abbreviatePrice(totalValue.toString())}
        </span>
      ) : null}

      <div
        className={cn(
          "absolute",
          isDetail ? "inset-x-0 bottom-16 top-6" : "inset-x-8 bottom-11 top-5",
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

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/35 to-transparent px-4 text-center",
          isDetail ? "pb-3 pt-10" : "pb-2.5 pt-8",
        )}
      >
        <p
          className={cn(
            "truncate font-bold uppercase tracking-wide text-white",
            isDetail ? "text-lg" : "text-sm",
          )}
        >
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
    </div>
  );
}
