'use client';

import { Button } from '@nextui-org/react';
import { Item } from '@web/src/app/(translated)/[locale]/trade/client';
import ItemGlow from '@web/src/components/item/itemGlow';
import ProductsContext from '@web/src/hooks/products';
import { LayersIcon, TrashIcon } from 'lucide-react';
import Image from 'next/image';
import { useContext } from 'react';


interface IItemCard {
    item: Item;
    onClick?: (item: Item) => void;
    isInOffer?: boolean;
    isRight?: boolean;
}


const getItemCardStylings = (rarity: string) => {
    switch (rarity) {
        case 'Godly':
            return {
                typeColor: 'text-[#7F41EB]',
                glowColors: ['#7F41EB00', '#7F41EB', '#7F41EB00'],
                gradient:
                    'bg-gradient-to-tr from-[#7F41EB]/15 via-[#7F41EB]/5 to-[#7F41EB]/0',
                borderColor: 'border-[#7F41EB]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.purple.500/0.15),transparent)]',
            };
        case 'Ancient':
            return {
                typeColor: 'text-[#00FF00]',
                glowColors: ['#00FF0000', '#00FF00', '#00FF0000'],
                gradient:
                    'bg-gradient-to-tr from-[#00FF00]/15 via-[#00FF00]/5 to-[#00FF00]/0',
                borderColor: 'border-[#00FF00]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.green.500/0.15),transparent)]',
            };
        case 'Legendary':
            return {
                typeColor: 'text-[#FFD700]',
                glowColors: ['#FFD70000', '#FFD700', '#FFD70000'],
                gradient:
                    'bg-gradient-to-tr from-[#FFD700]/15 via-[#FFD700]/5 to-[#FFD700]/0',
                borderColor: 'border-[#FFD700]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.yellow.500/0.15),transparent)]',
            };
        case 'Rare':
            return {
                typeColor: 'text-[#0000FF]',
                glowColors: ['#0000FF00', '#0000FF', '#0000FF00'],
                gradient:
                    'bg-gradient-to-tr from-[#0000FF]/15 via-[#0000FF]/5 to-[#0000FF]/0',
                borderColor: 'border-[#0000FF]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.blue.500/0.15),transparent)]',
            };
        case 'Uncommon':
            return {
                typeColor: 'text-[#808080]',
                glowColors: ['#80808000', '#808080', '#80808000'],
                gradient:
                    'bg-gradient-to-tr from-[#808080]/15 via-[#808080]/5 to-[#808080]/0',
                borderColor: 'border-[#808080]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.gray.500/0.15),transparent)]',
            };
        case 'Common':
            return {
                typeColor: 'text-[#FF0000]',
                glowColors: ['#FF000000', '#FF0000', '#FF000000'],
                gradient:
                    'bg-gradient-to-tr from-[#FF0000]/15 via-[#FF0000]/5 to-[#FF0000]/0',
                borderColor: 'border-[#FF0000]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.red.500/0.15),transparent)]',
            };
        case 'Unique':
            return {
                typeColor: 'text-[#F09535]',
                glowColors: ['#F0953500', '#F09535', '#F0953500'],
                gradient:
                    'bg-gradient-to-tr from-[#F09535]/15 via-[#F09535]/5 to-[#F09535]/0',
                borderColor: 'border-gray-500',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.yellow.500/0.15),transparent)]',
            };
        default:
            return {
                typeColor: 'text-[#A9A9A9]',
                glowColors: ['#0F121C00', '#A9A9A9', '#0F121C00'],
                gradient:
                    'bg-gradient-to-tr from-[#A9A9A9]/15 via-[#A9A9A9]/5 to-[#A9A9A9]/0',
                borderColor: 'border-[#A9A9A9]',
                radialGradient:
                    'bg-[radial-gradient(circle,theme(colors.gray.400/0.15),transparent)]',
            };
    }
};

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

    const ItemActions = () => {
        return (
            <div className='absolute bottom-0 right-2 z-1'>
                <div className='flex flex-col max-w-[28px] w-full items-center justify-center gap-1'>
                    <div className='w-full rounded-md border-1 shadow-input flex flex-col items-center justify-center bg-[#191D29] border-grey'>
                        <Button
                            className='w-fit h-fit px-0 min-w-full'
                            onClick={() => {
                                isRight
                                    ? increaseReceiveItemQuantity(item)
                                    : increaseSendItemQuantity(item);
                            }}
                        >
                            <p>+</p>
                        </Button>
                        <p className='text-white text-[10px] font-semibold font-rubik'>
                            {item.quantity}
                        </p>
                        <Button
                            className='w-fit h-fit px-0 min-w-full'
                            onClick={handleReduceQty}
                        >
                            <p>-</p>
                        </Button>
                    </div>
                    <Button
                        className='bg-[#EA384D] p-1.5 rounded-none rounded-tr-md rounded-tl-md w-[28px] h-fit min-w-full'
                        onClick={handleRemoveItem}
                    >
                        <TrashIcon className='w-[10px] object-contain h-[11px]' />
                    </Button>
                </div>
            </div>
        );
    };

    return (
        <div
            key={`${item.title}-${item.rarity}`}
            className={`relative group transition-all duration-200 ease-in-out rounded-2xl ${gradient} ${borderColor} h-full w-full`}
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

                    <div className='relative z-10 flex flex-col h-full '>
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
                        <div className='grid gap-0.5 p-2'>
                            <p className={`text-sm font-medium ${typeColor}`}>
                                {item.type}
                            </p>
                            <h3 className={`font-semibold text-white ${item.title.length > 12 ? 'text-xs': 'text-base'}`}>
                                {item.title}
                            </h3>
                            <p className='font-medium text-white text-base'>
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
                ) && <ItemActions />
            ) : (
                selectedSendItems.find(
                    (items) => items.title === item.title
                ) && <ItemActions />
            )}
        </div>
    );
}
