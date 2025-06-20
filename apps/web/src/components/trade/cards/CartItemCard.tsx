'use client';

import fallbackImage from '@web/public/images/fallbackItemImage.png';
import { ItemRarity } from '@web/src/@types/api.responses';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { abbreviatePrice } from '@web/src/lib/utils';
import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import Decimal from 'decimal.js';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { memo, useCallback, useMemo } from 'react';
import { IoMdCart } from 'react-icons/io';

// ===== Component Parts =====

function CartItemQuantity({ quantity }: { quantity: number }) {
  return (
    <span className="absolute top-1 right-1 z-10 text-xs font-medium text-white bg-black/60 rounded px-1">
      x{quantity}
    </span>
  );
}

function CartItemHoverOverlay({ onClick, clearText }: { onClick: () => void; clearText: string }) {
  return (
    <div
      className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer z-20 group-hover:backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <IoMdCart className="h-6 w-6 text-white mb-1" />
      <span className="text-xs font-medium text-white">{clearText}</span>
    </div>
  );
}

// ===== Main Component =====

interface CartItemCardProps {
  item: SelectableItem;
  isRight?: boolean;
  disabled?: boolean;
  onRemove?: (item: SelectableItem) => void;
}

const CartItemCard = ({ item, isRight = false, disabled = false, onRemove }: CartItemCardProps) => {
  const t = useTranslations();

  // Simple rarity colors matching MobileItemCard
  const getRarityColor = (rarity: string): string => {
    switch (rarity) {
      case ItemRarity.UNIQUE:
        return '#D4AF37';
      case ItemRarity.CHROMA:
        return '#FE02D3';
      case ItemRarity.ANCIENT:
        return '#7952c2';
      case ItemRarity.GODLY:
        return '#9932CC';
      case ItemRarity.VINTAGE:
        return '#FFD700';
      case ItemRarity.LEGENDARY:
        return '#B22222';
      case ItemRarity.RARE:
        return '#3CB371';
      case ItemRarity.UNCOMMON:
        return '#4169E1';
      case ItemRarity.COMMON:
      default:
        return '#A9A9A9';
    }
  };

  // Get gradient based on rarity matching MobileItemCard
  const getRarityGradient = (rarity: string): string => {
    switch (rarity) {
      case ItemRarity.UNIQUE:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(212,175,55,0.05) 100%)';
      case ItemRarity.CHROMA:
        return 'linear-gradient(180deg, rgba(10,12,20,0.9) 0%, rgba(217,0,0,0.03) 20%, rgba(224,218,50,0.03) 40%, rgba(1,216,3,0.03) 60%, rgba(0,208,218,0.03) 80%, rgba(62,15,214,0.03) 100%)';
      case ItemRarity.ANCIENT:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(121,82,194,0.08) 100%)';
      case ItemRarity.GODLY:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(153,50,204,0.08) 100%)';
      case ItemRarity.VINTAGE:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(255,215,0,0.05) 100%)';
      case ItemRarity.LEGENDARY:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(178,34,34,0.08) 100%)';
      case ItemRarity.RARE:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(60,179,113,0.08) 100%)';
      case ItemRarity.UNCOMMON:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(65,105,225,0.08) 100%)';
      case ItemRarity.COMMON:
      default:
        return 'linear-gradient(180deg, rgba(10,12,20,0.95) 0%, rgba(169,169,169,0.05) 100%)';
    }
  };

  // Special chroma properties
  const chromaBorder =
    'linear-gradient(90deg, #D90000, #E0DA32, #01D803, #00D0DA, #3E0FD6, #DC06E0)';

  const rarityColor = useMemo(
    () => (item.chroma ? '#FE02D3' : getRarityColor(item.rarity)),
    [item.rarity, item.chroma]
  );

  const rarityGradient = useMemo(() => getRarityGradient(item.rarity), [item.rarity]);

  const itemPrice = isRight
    ? item.currentPrices?.sellPrice?.toString() || '0'
    : item.currentPrices?.buyPrice?.toString() || '0';

  const { removeItemFromSelectedSendItems, removeItemFromSelectedReceiveItems } =
    useProductsStore();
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
          borderBottom: item.chroma ? 'none' : `2px solid ${rarityColor}`,
        }}
      >
        {/* Rainbow static border for chroma items */}
        {item.chroma && (
          <div
            className="absolute bottom-0 left-0 right-0 h-[2px]"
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
                priority
                alt={item.displayName}
                className="object-contain"
                height={200}
                quality={75}
                src={item.image || fallbackImage}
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
              <CoinIcon height={10} width={10} />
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
          <CartItemHoverOverlay clearText={t('PAGES.TRADE.COMMON.REMOVE')} onClick={handleRemove} />
        )}
      </div>
    </div>
  );
};

export default memo(CartItemCard);
