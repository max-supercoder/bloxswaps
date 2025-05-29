'use client';

import fallbackImage from '@web/public/images/fallbackItemImage.png';
import { InventoryItem } from '@web/src/@types/api.responses';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { useIsMobile } from '@web/src/hooks/useIsMobile';
import { InventoryViewMode } from '@web/src/hooks/useSendInventorySync';
import { abbreviatePrice } from '@web/src/lib/utils';
import { useInventoryStore } from '@web/src/stores/inventory';
import { SelectableItem, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { getItemCardStylings } from '@web/src/utils/itemStyles';
import Decimal from 'decimal.js';
import { AnimatePresence } from 'framer-motion';
import { LayersIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import NextImage from 'next/image';
import { memo, useCallback, useMemo } from 'react';
import { MdRemoveShoppingCart } from 'react-icons/md';
import ItemActions from './ItemActions';
import ItemGlow from './itemGlow';

const baseCardStyles = {
  base: 'relative group h-full w-full rounded-md transition-all duration-200 ease-in-out flex justify-start items-start py-[1.25px] pr-[1.25px]',
} as const;

const ItemRemoveButton = function ItemRemoveButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations();
  return (
    <button
      className="absolute inset-0 rounded-md z-50 h-full w-full opacity-0 hover:opacity-100 will-change-[opacity] transition-all duration-200 ease-in-out backdrop-blur-sm flex flex-col justify-center items-center cursor-pointer"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onClick();
        }
      }}
    >
      <MdRemoveShoppingCart className="text-red-500 text-2xl" />
      <p className="text-red-500 text-sm">{t('PAGES.TRADE.COMMON.REMOVE')}</p>
    </button>
  );
};

const ItemQuantity = function ItemQuantity({
  quantity,
  isInOffer,
}: {
  quantity: number;
  isInOffer: boolean;
}) {
  return (
    <div className="absolute right-2 top-2 z-50">
      <div className="flex gap-1 items-center justify-center drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">
        {!isInOffer ? <LayersIcon className="object-cover h-4 w-4 text-slate-500" /> : null}
        <p className="text-right text-slate-500 text-[12px] font-bold">{quantity}x</p>
      </div>
    </div>
  );
};

const OverstockOverlay = function OverstockOverlay() {
  const t = useTranslations();

  return (
    <div className="absolute inset-0 rounded-md z-50 h-full w-full pointer-events-none flex items-center justify-center">
      <div className="absolute inset-0 bg-black/55 rounded-md" />
      <p className="text-white/60 text-medium font-bold tracking-[0.15em] select-none uppercase opacity-15">
        {t('PAGES.TRADE.COMMON.OVERSTOCK')}
      </p>
    </div>
  );
};

const ItemPrice = function ItemPrice({ price }: { price: string }) {
  const displayPrice = useMemo(() => {
    const decimalPrice = new Decimal(price);
    if (decimalPrice.gte(1000)) {
      return abbreviatePrice(price);
    } else if (decimalPrice.gte(1)) {
      return decimalPrice.toFixed(1);
    } else {
      return decimalPrice.toFixed(0);
    }
  }, [price]);

  return (
    <p className="font-medium text-white text-xs md:text-sm inline-flex items-center gap-0.5 ">
      <CoinIcon />
      {displayPrice}
    </p>
  );
};

const OfferPrice = function OfferPrice({ price, isRight }: { price: string; isRight: boolean }) {
  return (
    <div className="grid gap-0.5 p-1 place-items-start text-start">
      <ItemPrice price={price} />
    </div>
  );
};

const ItemDetails = function ItemDetails({
  type,
  title,
  price,
  typeColor,
  isRight,
}: {
  type: string;
  title: string;
  price: string;
  typeColor: string;
  isRight: boolean;
}) {
  const titleClassName = useMemo(() => `font-semibold text-white text-xs truncate`, []);

  return (
    <div className="grid gap-0.5 p-1 place-items-start text-start z-50">
      <p
        className={`text-sm font-medium text-transparent bg-clip-text ${typeColor} text-ellipsis overflow-hidden`}
      >
        {type}
      </p>
      <h3 className={titleClassName} title={title}>
        {title}
      </h3>
      <ItemPrice price={price} />
    </div>
  );
};

interface IItemCard {
  item: InventoryItem | SelectableItem;
  onClick?: (item: InventoryItem | SelectableItem) => void;
  isInOffer?: boolean;
  isRight?: boolean;
  disabled?: boolean;
  quantity?: number;
  isOverstock?: boolean;
}

const ItemCard = memo(function ItemCard({
  item,
  onClick,
  isInOffer,
  isRight = false,
  disabled = false,
  quantity,
  isOverstock = false,
}: IItemCard) {
  const isMobile = useIsMobile();
  const { gradient, radialGradient, typeColor, glowColors, primaryBg } = useMemo(
    () => getItemCardStylings(item.rarity),
    [item.rarity]
  );

  const {
    selectedReceiveItems,
    selectedSendItems,
    removeItemFromSelectedSendItems,
    removeItemFromSelectedReceiveItems,
    reduceSendItemQuantity,
    reduceReceiveItemQuantity,
    increaseReceiveItemQuantity,
    increaseSendItemQuantity,
    addSendItem,
    addReceiveItem,
  } = useProductsStore();

  const { activeTrade } = useTradeStore();
  const { sendTradeActiveTab } = useInventoryStore();
  const hasActiveTrade = !!activeTrade;

  const isSelected = useMemo(() => {
    const selectedItems = isRight ? selectedReceiveItems : selectedSendItems;
    return selectedItems.some((items) => items.id === item.id);
  }, [isRight, item.id, selectedReceiveItems, selectedSendItems]);

  const handleRemoveItem = useCallback(() => {
    if (hasActiveTrade || disabled) return;

    if (isRight) {
      removeItemFromSelectedReceiveItems(item);
    } else {
      removeItemFromSelectedSendItems(item);
    }
  }, [
    isRight,
    item,
    removeItemFromSelectedReceiveItems,
    removeItemFromSelectedSendItems,
    hasActiveTrade,
    disabled,
  ]);

  const handleReduceQty = useCallback(() => {
    if (hasActiveTrade || disabled) return;

    if (isRight) {
      reduceReceiveItemQuantity(item);
    } else {
      reduceSendItemQuantity(item);
    }
  }, [isRight, item, reduceReceiveItemQuantity, reduceSendItemQuantity, hasActiveTrade, disabled]);

  const handleIncreaseQty = useCallback(() => {
    if (hasActiveTrade || disabled) return;

    if (isRight) {
      increaseReceiveItemQuantity(item);
    } else {
      increaseSendItemQuantity(item);
    }
  }, [
    isRight,
    item,
    increaseReceiveItemQuantity,
    increaseSendItemQuantity,
    hasActiveTrade,
    disabled,
  ]);

  const handleClick = useCallback(() => {
    if (hasActiveTrade || disabled || isOverstock) return;

    if (!onClick) {
      if (isSelected) {
        return handleIncreaseQty();
      }

      if (isRight && !isInOffer) {
        addReceiveItem(item);
      } else if (!isRight && !isInOffer) {
        addSendItem(item);
      }

      if (isRight && isInOffer) {
        removeItemFromSelectedReceiveItems(item);
      } else if (!isRight && isInOffer) {
        removeItemFromSelectedSendItems(item);
      }
    } else {
      onClick?.(item);
    }
  }, [
    onClick,
    isRight,
    isInOffer,
    addReceiveItem,
    item,
    addSendItem,
    removeItemFromSelectedReceiveItems,
    removeItemFromSelectedSendItems,
    hasActiveTrade,
    disabled,
    isOverstock,
    handleIncreaseQty,
    isSelected,
  ]);

  const cardClassName = useMemo(() => {
    const baseClass = `${baseCardStyles.base}`;
    const cursorClass = isOverstock ? 'cursor-not-allowed' : 'hover:cursor-pointer';

    if (item.chroma) {
      return `${baseClass} bg-[linear-gradient(to_top_right,#D900008C_0%,#E0DA328C_5%,#01D8038C_10%,#00D0DA8C_20%,#3E0FD68C_30%,#DC06E08C_60%,#DC06E026_100%)] rounded-md overflow-hidden ${cursorClass}`;
    }
    return `${baseClass} ${gradient} rounded-md overflow-hidden ${cursorClass}`;
  }, [item.chroma, gradient, isOverstock]);

  const imageClassName = useMemo(
    () =>
      `transition-transform duration-300 ease-in-out  h-full w-full ${isOverstock ? '' : 'group-hover:rotate-12 group-hover:scale-110'} object-contain absolute`,
    [isOverstock]
  );

  const glowClassName = useMemo(
    () =>
      `absolute inset-0 transition-all duration-300 ease-in-out opacity-20 lg:saturate-150 hidden lg:block ${radialGradient} ${isOverstock ? 'blur-md rotate-[180deg]' : ''}`,
    [radialGradient, isOverstock]
  );

  const shouldPrioritize = useMemo(() => {
    if (sendTradeActiveTab === InventoryViewMode.USER && item.userQuantity) {
      return isInOffer || (!onClick && item.userQuantity > 0);
    }
    return isInOffer || (!onClick && item.availableQuantity > 0);
  }, [isInOffer, onClick, item.availableQuantity, item.userQuantity, sendTradeActiveTab]);

  const itemPrice = useMemo(() => {
    if (isRight) {
      return item.currentPrices?.sellPrice?.toString() || '0';
    } else {
      return item.currentPrices?.buyPrice?.toString() || '0';
    }
  }, [isRight, item.currentPrices]);

  const itemActionsContent = useMemo(() => {
    if (!isInOffer && isSelected && !isOverstock) {
      return (
        <ItemActions
          isRight={isRight}
          item={item}
          onDecrease={handleReduceQty}
          onIncrease={handleIncreaseQty}
          onRemove={handleRemoveItem}
        />
      );
    }
    return null;
  }, [
    isInOffer,
    isSelected,
    isOverstock,
    isRight,
    item,
    handleReduceQty,
    handleIncreaseQty,
    handleRemoveItem,
  ]);

  return (
    <div className="relative h-full w-full">
      {isInOffer && !isOverstock && <ItemRemoveButton onClick={handleRemoveItem} />}
      <button
        key={`${item.id}-${item.rarity}-${item.chroma ? 'chroma' : ''}`}
        className={cardClassName}
        disabled={disabled || isOverstock}
        tabIndex={isOverstock ? -1 : 0}
        onClick={handleClick}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isOverstock) {
            handleClick();
          }
        }}
      >
        <div
          className={`relative rounded-md p-2 transition-all duration-200 ease-in-out h-full w-full ${primaryBg}`}
        >
          <div
            className={`absolute inset-0 rounded-md opacity-50 group-hover:opacity-100 will-change-[opacity] ${radialGradient}  h-full w-full hidden lg:block`}
          />
          <div
            className={`absolute inset-0 rounded-md opacity-0 group-hover:opacity-100 will-change-[opacity] bg-gradient-to-bl hidden lg:block ${gradient}  h-full w-full`}
          />
          <div
            className={`absolute inset-0 rounded-md opacity-65 group-hover:opacity-100 will-change-[opacity] ${gradient}  h-full w-full hidden lg:block`}
          />

          <div className="relative z-10 flex flex-col h-full w-full">
            <div className="relative w-full h-full flex items-center justify-center">
              <NextImage
                alt={item.displayName}
                className={imageClassName}
                height={100}
                priority={shouldPrioritize}
                quality={65}
                src={item.image || fallbackImage}
                width={100}
              />
            </div>
            {isInOffer ? (
              <OfferPrice isRight={isRight} price={itemPrice} />
            ) : (
              <ItemDetails
                isRight={isRight}
                price={itemPrice}
                title={item.displayName}
                type={item.type}
                typeColor={typeColor}
              />
            )}
          </div>
          <div className={glowClassName}>
            <ItemGlow
              key={`${item.id}-${item.rarity}-${item.chroma ? 'chroma' : ''}`}
              colors={
                item.chroma
                  ? [
                      '#D900008C',
                      '#E0DA328C',
                      '#01D8038C',
                      '#00D0DA8C',
                      '#3E0FD68C',
                      '#DC06E08C',
                      '#DC06E026',
                    ]
                  : glowColors
              }
            />
          </div>
        </div>

        {quantity ? <ItemQuantity isInOffer={isInOffer ?? false} quantity={quantity} /> : null}
        {isOverstock && <OverstockOverlay />}
      </button>

      {isMobile ? (
        itemActionsContent
      ) : (
        <AnimatePresence mode="wait">{itemActionsContent}</AnimatePresence>
      )}
    </div>
  );
});

export default ItemCard;
