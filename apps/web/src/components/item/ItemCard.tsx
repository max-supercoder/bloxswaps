'use client';

import Coin from '@web/src/components/icons/svgs/coin.svg';
import { Item } from '@web/src/data/mockData';
import { useProductsStore } from '@web/src/stores/products';
import { getItemCardStylings } from '@web/src/utils/itemStyles';
import { AnimatePresence } from 'framer-motion';
import { LayersIcon } from 'lucide-react';
import NextImage from 'next/image';
import { memo, useCallback, useMemo } from 'react';
import { MdRemoveShoppingCart } from 'react-icons/md';
import AnimatedImage from '../common/AnimatedImage';
import ItemActions from './ItemActions';
import ItemGlow from './itemGlow';

const baseCardStyles = {
  base: 'relative group h-full w-full rounded-md transition-all duration-200 ease-in-out flex justify-start items-start py-[1.25px]',
  right: 'pr-[1.3px]',
  left: 'pl-[1.25px]',
} as const;

const ItemRemoveButton = memo(function ItemRemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="absolute inset-0 bg-black/50 rounded-md z-50 h-full w-full opacity-0 hover:opacity-100 will-change-[opacity] transition-all duration-200 ease-in-out backdrop-blur-sm flex flex-col justify-center items-center cursor-pointer"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onClick();
        }
      }}
    >
      <MdRemoveShoppingCart className="text-red-500 text-2xl" />
      <p className="text-red-500 text-sm">Remove</p>
    </button>
  );
});

const ItemQuantity = memo(function ItemQuantity({
  quantity,
  isInOffer,
}: {
  quantity: number;
  isInOffer: boolean;
}) {
  return (
    <div className="absolute right-2 top-2">
      <div className="flex gap-1 items-center justify-center">
        {!isInOffer ? <LayersIcon className="object-cover h-4 w-4 text-slate-500" /> : null}
        <p className="text-right text-slate-500 text-[12px] font-bold ">{quantity}x</p>
      </div>
    </div>
  );
});

const CoinIcon = memo(function CoinIcon() {
  return (
    <NextImage
      alt="coin"
      height={14}
      loading="eager"
      priority={true}
      src={Coin}
      unoptimized={true}
      width={14}
    />
  );
});

const ItemPrice = memo(function ItemPrice({ price }: { price: number }) {
  return (
    <p className="font-medium text-white text-xs md:text-sm inline-flex items-center gap-0.5 ">
      <CoinIcon />
      {price.toFixed(2)}
    </p>
  );
});

const OfferPrice = memo(function OfferPrice({ price }: { price: number }) {
  return (
    <div className="grid gap-0.5 p-1 place-items-start text-start">
      <ItemPrice price={price} />
    </div>
  );
});

const ItemDetails = memo(function ItemDetails({
  type,
  title,
  price,
  typeColor,
  titleLength,
}: {
  type: string;
  title: string;
  price: number;
  typeColor: string;
  titleLength: number;
}) {
  const titleClassName = useMemo(
    () => `font-semibold text-white ${titleLength > 12 ? 'text-xs' : 'text-sm'}`,
    [titleLength]
  );

  return (
    <div className="grid gap-0.5 p-1 place-items-start text-start">
      <p
        className={`text-sm font-medium text-transparent bg-clip-text ${typeColor} text-ellipsis overflow-hidden`}
      >
        {type}
      </p>
      <h3 className={titleClassName}>{title}</h3>
      <ItemPrice price={price} />
    </div>
  );
});

interface IItemCard {
  item: Item;
  onClick?: (item: Item) => void;
  isInOffer?: boolean;
  isRight?: boolean;
}

export default memo(function ItemCard({ item, onClick, isInOffer, isRight = false }: IItemCard) {
  const { gradient, radialGradient, typeColor, glowColors } = useMemo(
    () => getItemCardStylings(item.rarity),
    [item.rarity]
  );

  const mirrorClass = useMemo(() => (isRight ? 'scale-x-100' : '-scale-x-100'), [isRight]);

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

  const handleRemoveItem = useCallback(() => {
    if (isRight) {
      removeItemFromSelectedReceiveItems(item);
    } else {
      removeItemFromSelectedSendItems(item);
    }
  }, [isRight, item, removeItemFromSelectedReceiveItems, removeItemFromSelectedSendItems]);

  const handleReduceQty = useCallback(() => {
    if (isRight) {
      reduceReceiveItemQuantity(item);
    } else {
      reduceSendItemQuantity(item);
    }
  }, [isRight, item, reduceReceiveItemQuantity, reduceSendItemQuantity]);

  const handleIncreaseQty = useCallback(() => {
    if (isRight) {
      increaseReceiveItemQuantity(item);
    } else {
      increaseSendItemQuantity(item);
    }
  }, [isRight, item, increaseReceiveItemQuantity, increaseSendItemQuantity]);

  const handleClick = useCallback(() => {
    if (!onClick) {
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
  ]);

  const cardClassName = useMemo(() => {
    return `${baseCardStyles.base} ${isRight ? baseCardStyles.left : baseCardStyles.right}`;
  }, [isRight]);

  const imageClassName = useMemo(
    () =>
      `transition-transform duration-300 ease-in-out group-hover:scale-110 ${
        isRight ? 'group-hover:rotate-12' : 'group-hover:-rotate-12'
      } object-cover absolute`,
    [isRight]
  );

  const glowClassName = useMemo(
    () =>
      `absolute inset-0 transition-all duration-300 ease-in-out opacity-10 group-hover:opacity-50 ${
        isRight ? 'group-hover:rotate-[180deg]' : 'group-hover:-rotate-180'
      } group-hover:blur-md ${mirrorClass}`,
    [isRight, mirrorClass]
  );

  const shouldPrioritize = useMemo(() => {
    return isInOffer || (!onClick && item.quantity > 0);
  }, [isInOffer, onClick, item.quantity]);

  const isSelected = useMemo(() => {
    const selectedItems = isRight ? selectedReceiveItems : selectedSendItems;
    return selectedItems.some((items) => items.title === item.title);
  }, [isRight, item.title, selectedReceiveItems, selectedSendItems]);

  return (
    <div className="relative h-full w-full">
      {isInOffer && <ItemRemoveButton onClick={handleRemoveItem} />}
      <button
        key={`${item.title}-${item.rarity}`}
        className={`${cardClassName} rounded-md overflow-hidden hover:cursor-pointer`}
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleClick();
          }
        }}
      >
        <div className={`h-full w-full ${gradient} absolute inset-0 ${mirrorClass}`} />
        <div className="relative rounded-md p-2 transition-all duration-200 ease-in-out h-full w-full bg-black">
          <div
            className={`absolute inset-0 rounded-md opacity-50 group-hover:opacity-100 will-change-[opacity] ${radialGradient} ${mirrorClass} h-full w-full`}
          />
          <div
            className={`absolute inset-0 rounded-md opacity-0 group-hover:opacity-100 will-change-[opacity] bg-gradient-to-bl ${gradient} ${mirrorClass} h-full w-full`}
          />
          <div
            className={`absolute inset-0 rounded-md opacity-65 group-hover:opacity-100 will-change-[opacity] ${gradient} ${mirrorClass} h-full w-full`}
          />

          <div className="relative z-10 flex flex-col h-full w-full">
            <div className="relative w-full h-full">
              <AnimatedImage
                alt={item.title}
                className={imageClassName}
                priority={shouldPrioritize}
                quality={65}
                src={item.image}
                unoptimized={true}
              />
            </div>
            {isInOffer ? (
              <OfferPrice price={item.price} />
            ) : (
              <ItemDetails
                price={item.price}
                title={item.title}
                titleLength={item.title.length}
                type={item.type}
                typeColor={typeColor}
              />
            )}
          </div>
          <div className={glowClassName}>
            <ItemGlow
              key={`${item.title}-${item.rarity}`}
              endColor={glowColors[2] ?? ''}
              midColor={glowColors[1] ?? ''}
              startColor={glowColors[0] ?? ''}
            />
          </div>
        </div>

        <ItemQuantity isInOffer={isInOffer ?? false} quantity={item.quantity} />
      </button>
      <AnimatePresence>
        {!isInOffer && isSelected && (
          <ItemActions
            isRight={isRight}
            item={item}
            onDecrease={handleReduceQty}
            onIncrease={handleIncreaseQty}
            onRemove={handleRemoveItem}
          />
        )}
      </AnimatePresence>
    </div>
  );
});
