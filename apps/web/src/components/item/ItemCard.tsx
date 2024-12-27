'use client';

import { Card, cn } from '@nextui-org/react';
import { Item } from '@web/src/app/(translated)/[locale]/trade/client';
import ItemGlow from '@web/src/components/item/itemGlow';
import ProductsContext from '@web/src/hooks/products';
import { getItemCardStylings } from '@web/src/utils/itemStyles';
import { LayersIcon } from 'lucide-react';
import Image from 'next/image';
import { useContext } from 'react';

import ItemActions from './ItemActions';

interface IItemCard {
    item: Item;
    onClick?: (item: Item) => void;
    isInOffer?: boolean;
    isRight?: boolean;
}

export default function ItemCard({
    item,
    onClick,
    isInOffer,
    isRight,
}: IItemCard) {
    const { gradient, borderColor, radialGradient, typeColor, glowColors } =
        getItemCardStylings(item.rarity);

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

    const handleRemoveItem = () => {
        if (isRight) {
            removeItemFromReceiveItems(item);
        } else {
            removeItemFromSendItems(item);
        }
    };

    const handleReduceQty = () => {
        if (isRight) {
            reduceReceiveItemQuantity(item);
        } else {
            reduceSendItemQuantity(item);
        }
    };

    const handleIncreaseQty = () => {
        if (isRight) {
            increaseReceiveItemQuantity(item);
        } else {
            increaseSendItemQuantity(item);
        }
    };

    return (
        <Card
            key={`${item.title}-${item.rarity}`}
            isPressable
            className={cn(
                "relative group h-full w-full rounded-2xl transition-all duration-200 ease-in-out flex justify-start items-start",
                gradient,
                borderColor
            )}
            onClick={() => {
                if (onClick) onClick(item);
            }}
        >
            {/* That linear gradient represents the gradient border */}
            <div
                className={`relative overflow-hidden rounded-2xl py-[1.5px] pl-[1.5px] ${gradient} transition-all duration-200 ease-in-out h-full w-full`}
            >
                <div className='relative bg-[#0F121C] rounded-2xl p-2 transition-all duration-200 ease-in-out h-full'>
                    {/* Radial gradient background */}
                    <div
                        className={`absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-5 ${radialGradient}`}
                    />
                    {/* Bottom-left to top-right gradient (blinks on hover) */}
                    <div
                        className={`absolute inset-0 rounded-2xl transition-all duration-300 ease-in-out ${gradient}`}
                    />
                    {/* New bottom-left glow gradient */}
                    <div className='absolute inset-0 rounded-2xl bg-gradient-to-bl from-transparent via-[#7F41EB]/0 to-[#7F41EB]/0 group-hover:via-[#7F41EB]/50 group-hover:to-[#7F41EB]/50 transition-all duration-300 ease-in-out opacity-0 group-hover:opacity-5' />
                    {/* New top-left glow gradient */}
                    <div className='absolute inset-0 rounded-2xl bg-gradient-to-tl from-transparent via-[#7F41EB]/0 to-[#7F41EB]/0 group-hover:via-[#7F41EB]/50 group-hover:to-[#7F41EB]/50 transition-all duration-300 ease-in-out opacity-0 group-hover:opacity-5' />

                    <div className='relative z-10 flex flex-col h-full w-full'>
                        <div className='relative w-34 h-full'>
                            <Image
                                src={item.image}
                                alt={item.title}
                                width={150}
                                height={150}
                                className='transition-transform duration-300 ease-in-out group-hover:scale-110 object-cover absolute'
                                priority
                            />
                        </div>
                        <div className='grid gap-0.5 p-2  place-items-start text-start'>
                            <p className={`text-sm font-medium ${typeColor} drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]`}>
                                {item.type}
                            </p>
                            <h3 className={`font-semibold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] ${item.title.length > 12 ? 'text-xs': 'text-base'}`}>
                                {item.title}
                            </h3>
                            <p className='font-medium text-white text-base drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]'>
                                ${item.price.toFixed(2)}
                            </p>
                        </div>
                    </div>
                    <div className='absolute inset-0 transition-all duration-300 ease-in-out opacity-50 group-hover:opacity-70 group-hover:skew-x-6 group-hover:rotate-180 group-hover:scale-150 group-hover:blur-md'>
                        <ItemGlow 
                            key={`${item.title}-${item.rarity}`}
                            startColor={glowColors[0]}
                            midColor={glowColors[1]}
                            endColor={glowColors[2]}
                        />
                        <div className='absolute inset-0 transition-all duration-300 ease-in-out opacity-0 group-hover:opacity-100' />
                    </div>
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
            {isInOffer ? (
                <></>
            ) : isRight ? (
                selectedReceiveItems.find(
                    (items) => items.title === item.title
                ) && (
                    <ItemActions
                        item={item}
                        isRight={isRight ?? false}
                        onIncrease={handleIncreaseQty}
                        onDecrease={handleReduceQty}
                        onRemove={handleRemoveItem}
                    />
                )
            ) : (
                selectedSendItems.find(
                    (items) => items.title === item.title
                ) && (
                    <ItemActions
                        item={item}
                        isRight={isRight ?? false}
                        onIncrease={handleIncreaseQty}
                        onDecrease={handleReduceQty}
                        onRemove={handleRemoveItem}
                    />
                )
            )}
        </Card>
    );
}
