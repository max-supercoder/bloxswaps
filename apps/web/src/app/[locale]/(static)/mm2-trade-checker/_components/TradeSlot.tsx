"use client";

import type { ItemDetailsQuantityResponseDto } from "@bloxswaps/dto";
import { PlusIcon } from "@phosphor-icons/react";
import fallbackImage from "@web/public/images/fallbackItemImage.png";
import {
  getRarityColor,
  getRarityGradient,
} from "@web/src/components/trade/cards/utils/color";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import Decimal from "decimal.js";
import Image from "next/image";
import { useMemo } from "react";

export type TradeSlotItem = {
  item: ItemDetailsQuantityResponseDto;
  quantity: number;
};

type TradeSlotProps = {
  slot: TradeSlotItem | null;
  onClick: () => void;
};

export default function TradeSlot({ slot, onClick }: TradeSlotProps) {
  if (!slot) {
    return (
      <button
        type="button"
        className="aspect-square w-full rounded-lg border-2 border-dashed border-white/10 hover:border-white/30 bg-white/[0.02] hover:bg-white/[0.04] flex items-center justify-center cursor-pointer transition-all"
        onClick={onClick}
      >
        <PlusIcon className="h-7 w-7 text-white/30" weight="bold" />
      </button>
    );
  }

  const { item, quantity } = slot;

  return <FilledSlot item={item} quantity={quantity} onClick={onClick} />;
}

function FilledSlot({
  item,
  quantity,
  onClick,
}: {
  item: ItemDetailsQuantityResponseDto;
  quantity: number;
  onClick: () => void;
}) {
  const rarityColor = useMemo(
    () => (item.chroma ? "#FE02D3" : getRarityColor(item.rarity)),
    [item.rarity, item.chroma],
  );
  const rarityGradient = useMemo(
    () => getRarityGradient(item.rarity),
    [item.rarity],
  );
  const marketPrice = useMemo(() => {
    const price = item.currentPrices?.marketPrice;
    return price ? abbreviatePrice(new Decimal(price).toString()) : "0";
  }, [item.currentPrices?.marketPrice]);

  const chromaBorder =
    "linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)";

  return (
    <button
      type="button"
      className="aspect-square w-full rounded-lg overflow-hidden relative cursor-pointer hover:ring-1 hover:ring-white/20 transition-all"
      style={{
        background: rarityGradient,
        borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
      }}
      onClick={onClick}
    >
      {item.chroma && (
        <div
          className="absolute bottom-0 left-0 right-0 z-50 h-0.5"
          style={{ background: chromaBorder }}
        />
      )}

      {quantity > 1 && (
        <span className="absolute top-1 right-1 z-10 text-xs font-medium text-gray-300">
          x{quantity}
        </span>
      )}

      <div className="h-full w-full flex flex-col items-center justify-center p-1.5 gap-0.5">
        <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0">
          <Image
            unoptimized
            alt={item.displayName}
            className="object-contain"
            fill
            src={item.image || fallbackImage}
          />
        </div>
        <p className="text-[10px] sm:text-xs font-semibold text-white truncate w-full text-center leading-tight">
          {item.displayName}
        </p>
        <div className="flex items-center gap-0.5">
          <CoinIcon className="w-3 h-3" />
          <span className="text-[10px] sm:text-xs font-medium text-gray-400">
            {marketPrice}
          </span>
        </div>
      </div>
    </button>
  );
}
