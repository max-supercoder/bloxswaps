'use client';
import { Button, Tab, Tabs, useDisclosure } from '@nextui-org/react';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import Logo from '@web/src/components/icons/Logo';
import MidFilters from '@web/src/components/trade/MidFilters';
import ReceiveTrade from '@web/src/components/trade/ReceiveTrade';
import SendTrade from '@web/src/components/trade/SendTrade';
import { useAuthContext } from '@web/src/hooks/auth';
import { useProductsContext } from '@web/src/hooks/products';

export interface Item {
    title: string;
    type: string;
    price: number;
    image: string;
    quantity: number;
    rarity: string;
}

interface ClientData {
    variant: string;
    color: string;
    item: Item;
}

export const data: ClientData[] = [
    {
        variant: 'yellow',
        color: '#E5C800',
        item: {
            title: 'Icebreaker',
            type: 'Knife',
            price: 2.25,
            image: '/images/knife.png',
            quantity: 87,
            rarity: 'Godly',
        },
    },
    {
        variant: 'red',
        color: '#D70308',
        item: {
            title: 'Elderwood Scythe',
            type: 'Knife',
            price: 3.5,
            image: '/images/knife.png',
            quantity: 34,
            rarity: 'Ancient',
        },
    },
    {
        variant: 'purple',
        color: '#7F41EB',
        item: {
            title: 'Chroma Darkbringer',
            type: 'Knife',
            price: 4.75,
            image: '/images/knife.png',
            quantity: 92,
            rarity: 'Legendary',
        },
    },
    {
        variant: 'orange',
        color: '#F09535',
        item: {
            title: 'Frostbite',
            type: 'Gun',
            price: 1.75,
            image: '/images/knife.png',
            quantity: 15,
            rarity: 'Rare',
        },
    },
    {
        variant: 'multi-color',
        color: 'linear-gradient(-60deg, #0F121C00 0%, #D900001A 100%, #E0DA321A 100%, #01D8031A 100%, #00D0DA1A 100%, #3E0FD61A 100%, #DC06E01A 100%, #0F121C001A 100%, #0F121C00 0%)',
        item: {
            title: 'Bioblade',
            type: 'Knife',
            price: 0.75,
            image: '/images/knife.png',
            quantity: 73,
            rarity: 'Common',
        },
    },
    {
        variant: 'pink',
        color: '#FE02D3',
        item: {
            title: 'Eternal IV',
            type: 'Knife',
            price: 5.25,
            image: '/images/knife.png',
            quantity: 45,
            rarity: 'Godly',
        },
    },
    {
        variant: 'green',
        color: '#00CB00',
        item: {
            title: 'Batwing',
            type: 'Knife',
            price: 3.25,
            image: '/images/knife.png',
            quantity: 28,
            rarity: 'Ancient',
        },
    },
    {
        variant: 'aqua',
        color: '#75FBFC',
        item: {
            title: 'Luger',
            type: 'Gun',
            price: 2.0,
            image: '/images/knife.png',
            quantity: 96,
            rarity: 'Legendary',
        },
    },
    {
        variant: 'gray',
        color: '#878787',
        item: {
            title: 'Deathshard',
            type: 'Knife',
            price: 1.5,
            image: '/images/knife.png',
            quantity: 61,
            rarity: 'Rare',
        },
    },
    {
        variant: 'yellow',
        color: '#E5C800',
        item: {
            title: 'Prismatic',
            type: 'Knife',
            price: 0.5,
            image: '/images/knife.png',
            quantity: 83,
            rarity: 'Common',
        },
    },
    {
        variant: 'red',
        color: '#D70308',
        item: {
            title: 'Chroma Laser',
            type: 'Gun',
            price: 4.25,
            image: '/images/knife.png',
            quantity: 12,
            rarity: 'Godly',
        },
    },
    {
        variant: 'purple',
        color: '#7F41EB',
        item: {
            title: 'Log Chopper',
            type: 'Knife',
            price: 3.75,
            image: '/images/knife.png',
            quantity: 67,
            rarity: 'Ancient',
        },
    },
    {
        variant: 'orange',
        color: '#F09535',
        item: {
            title: 'Tides',
            type: 'Knife',
            price: 2.5,
            image: '/images/knife.png',
            quantity: 39,
            rarity: 'Legendary',
        },
    },
    {
        variant: 'multi-color',
        color: 'linear-gradient(0deg, rgba(15, 18, 28, 0.00) 8.05%, #D90000 24.95%, #E0DA32 35.74%, #01D803 44.55%, #00D0DA 54.2%, #3E0FD6 66.36%, #DC06E0 74.81%, rgba(15, 18, 28, 0.00) 91.95%)',
        item: {
            title: 'Shark',
            type: 'Gun',
            price: 1.25,
            image: '/images/knife.png',
            quantity: 54,
            rarity: 'Rare',
        },
    },
    {
        variant: 'pink',
        color: '#FE02D3',
        item: {
            title: 'Seer',
            type: 'Knife',
            price: 0.25,
            image: '/images/knife.png',
            quantity: 91,
            rarity: 'Common',
        },
    },
    {
        variant: 'green',
        color: '#00CB00',
        item: {
            title: 'Chroma Gemstone',
            type: 'Gun',
            price: 4.5,
            image: '/images/knife.png',
            quantity: 23,
            rarity: 'Godly',
        },
    },
    {
        variant: 'aqua',
        color: '#75FBFC',
        item: {
            title: 'Hallowscythe',
            type: 'Knife',
            price: 3.0,
            image: '/images/knife.png',
            quantity: 76,
            rarity: 'Ancient',
        },
    },
    {
        variant: 'gray',
        color: '#878787',
        item: {
            title: 'Heat',
            type: 'Gun',
            price: 2.75,
            image: '/images/knife.png',
            quantity: 48,
            rarity: 'Legendary',
        },
    },
];

export const getGradient = (rarity: string) => {
    switch (rarity) {
        case 'Godly':
            return 'bg-gradient-to-tr from-[#F0953542] via-pink-500 to-red-500';
        case 'Ancient':
            return 'bg-gradient-to-tr from-green-400 via-blue-500 to-purple-500';
        case 'Legendary':
            return 'bg-gradient-to-tr from-yellow-400 via-orange-500 to-red-500';
        case 'Rare':
            return 'bg-gradient-to-tr from-blue-400 via-teal-500 to-green-500';
        case 'Uncommon':
            return 'bg-gradient-to-tr from-gray-400 via-gray-500 to-gray-600';
        case 'Common':
            return 'bg-gradient-to-tr from-red-400 via-red-500 to-red-600';
        case 'Unique':
            return 'bg-gradient-to-tr from-gray-400 via-gray-500 to-gray-600';
        default:
            return 'bg-gradient-to-tr from-[#F0953542] via-pink-500 to-red-500';
    }
};

export const getBorderColor = (rarity: string) => {
    switch (rarity) {
        case 'Godly':
            return 'border-purple-500';
        case 'Ancient':
            return 'border-blue-500';
        case 'Legendary':
            return 'border-orange-500';
        case 'Rare':
            return 'border-green-500';
        case 'Uncommon':
            return 'border-gray-500';
        case 'Common':
            return 'border-red-500';
        default:
            return 'border-gray-500';
    }
};

export const getRadialGradient = (rarity: string) => {
    switch (rarity) {
        case 'Godly':
            return 'radial-gradient(circle, rgba(128,0,128,1) 0%, rgba(255,0,255,1) 50%, rgba(255,0,0,1) 100%)';
        case 'Ancient':
            return 'radial-gradient(circle, rgba(0,128,0,1) 0%, rgba(0,0,255,1) 50%, rgba(128,0,128,1) 100%)';
        case 'Legendary':
            return 'radial-gradient(circle, rgba(255,255,0,1) 0%, rgba(255,165,0,1) 50%, rgba(255,0,0,1) 100%)';
        case 'Rare':
            return 'radial-gradient(circle, rgba(0,0,255,1) 0%, rgba(0,128,128,1) 50%, rgba(0,128,0,1) 100%)';
        case 'Uncommon':
            return 'radial-gradient(circle, rgba(128,128,128,1) 0%, rgba(169,169,169,1) 50%, rgba(192,192,192,1) 100%)';
        case 'Common':
            return 'radial-gradient(circle, rgba(255,0,0,1) 0%, rgba(255,69,0,1) 50%, rgba(255,99,71,1) 100%)';
        default:
            return 'radial-gradient(circle, rgba(169,169,169,1) 0%, rgba(192,192,192,1) 50%, rgba(211,211,211,1) 100%)';
    }
};

export const getItemCardStylings = (rarity: string) => {
    switch (rarity) {
        case 'Godly':
            return {
                gradient:
                    'bg-gradient-to-tr from-purple-400 via-pink-500 to-red-500',
                borderColor: 'border-purple-500',
                radialGradient:
                    'radial-gradient(circle, rgba(128,0,128,1) 0%, rgba(255,0,255,1) 50%, rgba(255,0,0,1) 100%)',
            };
        case 'Ancient':
            return {
                gradient:
                    'bg-gradient-to-tr from-green-400 via-blue-500 to-purple-500',
                borderColor: 'border-blue-500',
                radialGradient:
                    'radial-gradient(circle, rgba(0,128,0,1) 0%, rgba(0,0,255,1) 50%, rgba(128,0,128,1) 100%)',
            };
        case 'Legendary':
            return {
                gradient:
                    'bg-gradient-to-tr from-yellow-400 via-orange-500 to-red-500',
                borderColor: 'border-orange-500',
                radialGradient:
                    'radial-gradient(circle, rgba(255,255,0,1) 0%, rgba(255,165,0,1) 50%, rgba(255,0,0,1) 100%)',
            };
        case 'Rare':
            return {
                gradient:
                    'bg-gradient-to-tr from-blue-400 via-teal-500 to-green-500',
                borderColor: 'border-green-500',
                radialGradient:
                    'radial-gradient(circle, rgba(0,0,255,1) 0%, rgba(0,128,128,1) 50%, rgba(0,128,0,1) 100%)',
            };
        case 'Uncommon':
            return {
                gradient:
                    'bg-gradient-to-tr from-gray-400 via-gray-500 to-gray-600',
                borderColor: 'border-gray-500',
                radialGradient:
                    'radial-gradient(circle, rgba(128,128,128,1) 0%, rgba(169,169,169,1) 50%, rgba(192,192,192,1) 100%)',
            };
        case 'Common':
            return {
                gradient:
                    'bg-gradient-to-tr from-red-400 via-red-500 to-red-600',
                borderColor: 'border-red-500',
                radialGradient:
                    'radial-gradient(circle, rgba(255,0,0,1) 0%, rgba(255,69,0,1) 50%, rgba(255,99,71,1) 100%)',
            };
        case 'Unique':
            return {
                gradient:
                    'bg-gradient-to-tr from-gray-400 via-gray-500 to-gray-600',
                borderColor: 'border-gray-500',
                radialGradient:
                    'radial-gradient(circle, rgba(169,169,169,1) 0%, rgba(192,192,192,1) 50%, rgba(211,211,211,1) 100%)',
            };
        default:
            return {
                gradient:
                    'bg-gradient-to-tr from-gray-400 via-gray-500 to-gray-600',
                borderColor: 'border-gray-500',
                radialGradient:
                    'bg-[radial-gradient(circle,rgba(169,169,169,1)_0%,rgba(192,192,192,1)_50%,rgba(211,211,211,1)_100%)]',
            };
    }
};

export default function Client() {
    const { isOpen, onOpen, onClose } = useDisclosure();
    const { isLoggedIn } = useAuthContext();
    const { selectedSendItems, selectedReceiveItems } = useProductsContext();

    return (
        <div className='w-full relative overflow-hidden bg-[#06080DCC] bg-trade bg-cover h-[calc(100dvh-4rem)]'>
            <div className='h-full grid grid-rows-[68px_1fr] min-[912px]:hidden relative'>
                <Tabs
                    aria-label='Options'
                    size='lg'
                    className='w-full '
                    classNames={{
                        base: 'w-full max-h-[68px] h-full !p-4 bg-dark',
                        tabList:
                            'w-full h-full min-h-7 bg-inputColor !py-2 gap-0 rounded-md',
                        panel: 'p-0 h-full',
                        tab: 'w-full h-full min-h-7 p-1',
                        cursor: 'bg-btn-grad rounded !text-white',
                        tabContent:
                            'text-center group-data-[selected=true]:text-white text-[#636F9B] text-xs font-medium font-rubik leading-tight',
                    }}
                >
                    <Tab key='you-offer' title='You Offer'>
                        <SendTrade />
                    </Tab>
                    <Tab key='you-receive' title='You receive'>
                        <ReceiveTrade />
                    </Tab>
                </Tabs>
                {/* mobile start trade button  */}
                {isLoggedIn === 1 &&
                    selectedSendItems.length > 0 &&
                    selectedReceiveItems.length > 0 && (
                        <div className='w-full absolute min-[786px]:block z-20 bottom-0 left-0 p-4 flex items-center justify-center'>
                            <Button
                                aria-label='start-trade'
                                className='max-w-[220px] w-full m-auto py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex'
                                variant='bordered'
                                onClick={onOpen}
                            >
                                <Logo />
                                <div className='text-white text-[13px] leading-4 font-semibold font-rubik'>
                                    Start Trade
                                </div>
                            </Button>
                        </div>
                    )}

                <SendItemsModal
                    isDrawerOpened={isOpen}
                    onClose={onClose}
                    onOpenChange={onOpen}
                />
            </div>
            <div className='hidden min-[912px]:grid min-[912px]:grid-cols-[1fr_260px_1fr] gap-5 justify-center h-full p-4'>
                <SendTrade />
                <MidFilters />
                <ReceiveTrade />
            </div>
        </div>
    );
}
