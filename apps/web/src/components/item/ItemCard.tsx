'use client';

import { Card } from '@nextui-org/react';
import { Item } from '@web/src/app/(translated)/[locale]/trade/client';
import AnimatedImage from '@web/src/components/common/AnimatedImage';
import ItemGlow from '@web/src/components/item/itemGlow';
import ProductsContext from '@web/src/hooks/products';
import { getItemCardStylings } from '@web/src/utils/itemStyles';
import { LayersIcon } from 'lucide-react';
import { memo, useCallback, useContext, useMemo } from 'react';

import ItemActions from './ItemActions';

interface IItemCard {
    item: Item;
    onClick?: (item: Item) => void;
    isInOffer?: boolean;
    isRight?: boolean;
}

// Memoize static styles
const baseCardStyles = {
    base: 'relative group h-full w-full rounded-md transition-all duration-200 ease-in-out flex justify-start items-start py-[1.25px]',
    right: 'pr-[1.25px]',
    left: 'pl-[1.25px]'
} as const;

// Memoize the component
export default memo(function ItemCard({
    item,
    onClick,
    isInOffer,
    isRight = false,
}: IItemCard) {
    isRight = false
    const { gradient, radialGradient, typeColor, glowColors } = useMemo(() => 
        getItemCardStylings(item.rarity),
        [item.rarity]
    );

    const mirrorClass = useMemo(() => 
        isRight ? '-scale-x-100' : 'scale-x-100',
        [isRight]
    );

    const {
        selectedReceiveItems,
        selectedSendItems,
        removeItemFromSendItems,
        removeItemFromReceiveItems,
        reduceSendItemQuantity,
        reduceReceiveItemQuantity,
        increaseReceiveItemQuantity,
        increaseSendItemQuantity,
    } = useContext(ProductsContext);

    // Memoize handlers
    const handleRemoveItem = useCallback(() => {
        if (isRight) {
            removeItemFromReceiveItems(item);
        } else {
            removeItemFromSendItems(item);
        }
    }, [isRight, item, removeItemFromReceiveItems, removeItemFromSendItems]);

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
        onClick?.(item);
    }, [onClick, item]);

    // Memoize computed classes
    const cardClassName = useMemo(() => {
        return `${baseCardStyles.base} ${isRight ? baseCardStyles.right : baseCardStyles.left}`;
    }, [isRight]);

    const imageClassName = useMemo(() => 
        `transition-transform duration-300 ease-in-out group-hover:scale-110 ${
            isRight ? 'group-hover:-rotate-12' : 'group-hover:rotate-12'
        } object-cover absolute`,
        [isRight]
    );

    const titleClassName = useMemo(() => 
        `font-semibold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] ${
            item.title.length > 12 ? 'text-xs' : 'text-base'
        }`,
        [item.title.length]
    );

    const glowClassName = useMemo(() => 
        `absolute inset-0 transition-all duration-300 ease-in-out opacity-10 group-hover:opacity-50 ${
            isRight ? 'group-hover:-rotate-[180deg]' : 'group-hover:rotate-180'
        } group-hover:blur-md ${mirrorClass}`,
        [isRight, mirrorClass]
    );

    // Determine if this card should be eagerly loaded
    const shouldPrioritize = useMemo(() => {
        // Prioritize first few items or items in view
        return isInOffer || (!onClick && item.quantity > 0);
    }, [isInOffer, onClick, item.quantity]);

    return (
        <Card
            key={`${item.title}-${item.rarity}`}
            isPressable
            classNames={{
                base: cardClassName
            }}
            onClick={handleClick}
        >
            <div className={`h-full w-full ${gradient} absolute inset-0 ${mirrorClass}`} />
            <div className='relative rounded-md p-2 transition-all duration-200 ease-in-out h-full w-full bg-black'>
                <div
                    className={`absolute inset-0 rounded-md opacity-50 group-hover:opacity-100 transition-all ${radialGradient} ${mirrorClass} h-full w-full`}
                />
                <div
                    className={`absolute left-0 top-0 rounded-md opacity-0 group-hover:opacity-100 transition-all bg-gradient-to-bl ${gradient} ${mirrorClass} h-full w-full`}
                />
                <div
                    className={`absolute left-0 top-0 rounded-md opacity-0 group-hover:opacity-100 transition-all bg-gradient-to-tl ${gradient} ${mirrorClass} h-full w-full`}
                />
                <div
                    className={`absolute inset-0 rounded-md opacity-65 group-hover:opacity-100 transition-all duration-300 ease-in-out ${gradient} ${mirrorClass}`}
                />

                <div className='relative z-10 flex flex-col h-full w-full'>
                    <div className='relative w-34 h-full'>
                        <AnimatedImage
                            src={item.image}
                            alt={item.title}
                            width={150}
                            height={150}
                            className={imageClassName}
                            priority={shouldPrioritize}
                            quality={65}
                            animation="scale"
                            prefetch={shouldPrioritize}
                            containerClassName="h-full"
                        />
                    </div>
                    <div className='grid gap-0.5 p-2 place-items-start text-start'>
                        <p className={`text-sm font-medium ${typeColor} drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]`}>
                            {item.type}
                        </p>
                        <h3 className={titleClassName}>
                            {item.title}
                        </h3>
                        <p className='font-medium text-white text-base drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]'>
                            ${item.price.toFixed(2)}
                        </p>
                    </div>
                </div>
                <div className={glowClassName}>
                    <ItemGlow
                        key={`${item.title}-${item.rarity}`}
                        startColor={glowColors[0]}
                        midColor={glowColors[1]}
                        endColor={glowColors[2]}
                    />
                    <div className='absolute inset-0 transition-all duration-300 ease-in-out opacity-0 group-hover:opacity-100' />
                </div>
            </div>
            {!onClick && (
                <div className='absolute right-2 top-2'>
                    <div className='flex gap-1 items-center justify-center'>
                        <LayersIcon className='object-cover h-4 w-4 text-slate-500' />
                        <p className='text-right text-slate-500 text-[8px] font-bold font-rubik'>
                            {item.quantity}
                        </p>
                    </div>
                </div>
            )}
            {isInOffer ? null : (
                (isRight ? selectedReceiveItems : selectedSendItems).find(
                    (items) => items.title === item.title
                ) && (
                    <ItemActions
                        item={item}
                        isRight={isRight}
                        onIncrease={handleIncreaseQty}
                        onDecrease={handleReduceQty}
                        onRemove={handleRemoveItem}
                    />
                )
            )}
        </Card>
    );
});
