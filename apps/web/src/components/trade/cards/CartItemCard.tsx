"use client";

import fallbackImage from "@web/public/images/fallbackItemImage.png";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import { type SelectableItem, useCartStore } from "@web/src/stores/cart";
import { useTradeStore } from "@web/src/stores/trade";
import Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { IoMdCart } from "react-icons/io";
import { getRarityColor, getRarityGradient } from "./utils/color";

// ===== Component Parts =====

function CartItemQuantity({ quantity }: { quantity: number }) {
  return (
    <span className="absolute top-1 right-1 z-10 text-xs font-medium text-white bg-black/60 rounded px-1">
      x{quantity}
    </span>
  );
}

function CartItemHoverOverlay({
  onClick,
  clearText,
}: {
  onClick: () => void;
  clearText: string;
}) {
  return (
    <button
      type="button"
      className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer z-20 group-hover:backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <IoMdCart className="h-6 w-6 text-white mb-1" />
      <span className="text-xs font-medium text-white">{clearText}</span>
    </button>
  );
}

// ===== Main Component =====

interface CartItemCardProps {
  item: SelectableItem;
  isRight?: boolean;
  disabled?: boolean;
  onRemove?: (item: SelectableItem) => void;
}

const CartItemCard = ({
  item,
  isRight = false,
  disabled = false,
  onRemove,
}: CartItemCardProps) => {
  const t = useTranslations();

  // Special chroma properties
  const chromaBorder =
    "linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)";

  const rarityColor = useMemo(
    () => (item.chroma ? "#FE02D3" : getRarityColor(item.rarity)),
    [item.rarity, item.chroma],
  );

  const rarityGradient = useMemo(
    () => getRarityGradient(item.rarity),
    [item.rarity],
  );

  const itemPrice = isRight
    ? item.currentPrices?.sellPrice?.toString() || "0"
    : item.currentPrices?.buyPrice?.toString() || "0";

  const {
    removeItemFromSelectedSendItems,
    removeItemFromSelectedReceiveItems,
  } = useCartStore();
  const { activeTrade } = useTradeStore();
  const hasActiveTrade = !!activeTrade;

  const handleRemove = useCallback(() => {
    if (hasActiveTrade || disabled) return;

    if (onRemove) {
      onRemove(item);
    } else {
      if (isRight) {
        removeItemFromSelectedReceiveItems(item);
      } else {
        removeItemFromSelectedSendItems(item);
      }
    }
  }, [
    hasActiveTrade,
    disabled,
    onRemove,
    item,
    isRight,
    removeItemFromSelectedReceiveItems,
    removeItemFromSelectedSendItems,
  ]);

  return (
    <div className="relative h-full w-full group select-none">
      <div
        className="h-full w-full flex items-center justify-center relative overflow-hidden rounded-none"
        style={{
          background: rarityGradient,
          borderBottom: item.chroma ? "none" : `2px solid ${rarityColor}`,
        }}
      >
        {/* Rainbow static border for chroma items */}
        {item.chroma && (
          <div
            className="absolute bottom-0 left-0 right-0 h-0.5"
            style={{
              background: chromaBorder,
            }}
          />
        )}

        {/* Quantity indicator */}
        <CartItemQuantity quantity={item.selectedQuantity} />

        {/* Main content - image and details */}
        <div className="flex flex-col h-full w-full p-2">
          {/* Image section - centered */}
          <div className="flex items-center justify-center flex-1">
            <div className="relative w-16 h-16">
              <Image
                alt={item.displayName}
                className="object-contain"
                height={200}
                src={item.image || fallbackImage}
                unoptimized
                width={200}
              />
            </div>
          </div>

          {/* Item details - compact */}
          <div className="flex flex-col items-start">
            <p className="text-[10px] font-medium text-white line-clamp-1 text-left leading-tight">
              {item.displayName}
            </p>
            <div className="flex items-center">
              <CoinIcon className="w-3 h-3" />
              <span className="text-xs font-medium text-gray-400 ml-0.5">
                {useMemo(() => {
                  const decimalPrice = new Decimal(itemPrice);
                  if (decimalPrice.gte(1000)) {
                    return abbreviatePrice(itemPrice);
                  } else if (decimalPrice.gte(1)) {
                    return decimalPrice.toFixed(1);
                  } else {
                    return decimalPrice.toFixed(0);
                  }
                }, [itemPrice])}
              </span>
            </div>
          </div>
        </div>

        {/* Hover overlay for removal */}
        {!disabled && !hasActiveTrade && (
          <CartItemHoverOverlay
            clearText={t("PAGES.TRADE.COMMON.REMOVE")}
            onClick={handleRemove}
          />
        )}
      </div>
    </div>
  );
};

export default memo(CartItemCard);
