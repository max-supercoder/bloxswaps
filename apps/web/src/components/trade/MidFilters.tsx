import { Button, Divider, ScrollShadow, useDisclosure } from '@nextui-org/react';
import Logo3D from '@web/public/images/tradeArrows.png';
import SendItemsModal from '@web/src/components/delivery-flow/modals/SendItemsModal';
import Logo from '@web/src/components/icons/Logo';
import PriceSelector from '@web/src/components/trade/PriceSelector';
import RarityFilters from '@web/src/components/trade/RarityFilters';
import { HelpCircle } from 'lucide-react';
import Image from 'next/image';

export default function MidFilters() {
    const { isOpen, onClose, onOpen } = useDisclosure();

    return (
        <div
            className='
        hidden
        min-[912px]:flex
        flex-col
        w-full
        h-[calc(100dvh-85px)]
        min-[912px]:h-[calc(100dvh-65px)]
        relative
        pt-6
        bg-[#0C0E15]
        rounded-t-md
        overflow-hidden /* Prevents the container from growing; child can scroll */
      '
        >
            {/* Decorative radial background */}
            <div className='absolute bg-custom-radial h-20 w-20 top-0 left-[30%] rounded-full transform rotate-90'></div>

            {/* Inner wrapper: also a flex column, uses full height */}
            <div className='flex flex-col h-full min-h-0'>
                {/* Top Section */}
                <div className='flex flex-col gap-2.5 px-4 '>
                    <Button
                        aria-label='start trade'
                        className='w-full bg-btn-grad rounded-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all'
                        onClick={onOpen}
                    >
                        <Logo />
                        <div className='text-white text-[13px] leading-4 font-semibold font-rubik'>
                            Start Trade
                        </div>
                    </Button>
                    <SendItemsModal
                        isDrawerOpened={isOpen}
                        onClose={onClose}
                        onOpenChange={onOpen}
                    />
                    <div className='w-full px-[15px] py-2.5 bg-grad-1 shadow-custom rounded-md justify-between items-center flex'>
                        <div className='flex-col justify-start items-start inline-flex gap-0.5'>
                            <p className='text-white text-[15px] leading-4 font-bold font-rubik'>
                                $0.00
                            </p>
                            <div className='justify-center items-center gap-1.5 inline-flex'>
                                <p className='text-white text-xs leading-3 font-medium font-rubik'>
                                    Needed for trade
                                </p>
                                <HelpCircle height={12.6} width={12.6} />
                            </div>
                        </div>
                        <Image
                            src={Logo3D}
                            width={40}
                            height={40}
                            alt='logo-3d'
                        />
                    </div>
                </div>

                {/* Filters Heading + Divider */}
                <div className='mt-5 flex items-center justify-between px-4 '>
                    <p className='text-white text-xs font-bold font-rubik'>
                        Filter Items
                    </p>
                    <Button className='px-[5px] py-[5px] min-w-[46px] h-fit bg-dark-red rounded-[3px] flex gap-1.5 justify-center items-center'>
                        <p className='text-white text-[10px] leading-3 font-semibold font-rubik'>
                            Reset
                        </p>
                    </Button>
                </div>

                <div className='w-full px-4'>
                    <Divider className='mt-2.5 w-full border-[#161A26] h-[0.5px] rounded-md' />
                </div>

                <div className='w-full px-3             mt-4'>
                    <PriceSelector highestPrice={100} />
                </div>

                {/* SCROLLABLE AREA for the Rarity Filters */}
                <ScrollShadow
                    className="flex-1 min-h-0 px-3 pb-1"
                    hideScrollBar
                >
                    <RarityFilters />
                </ScrollShadow>

                <div className='mt-auto bg-transparent w-full relative bg-gradient-to-t from-[#D7030852] to-transparent'>
                    <div className='h-full w-full'>
                        <Image
                            src='/svg/Logo.svg'
                            priority
                            width={110}
                            height={26}
                            alt='bloxswaps-logo'
                            className='object-cover w-[50%] min-[912px]:max-h-28 min-[912px]:w-[80%] m-auto'
                        />
                        <div className='overflow-clip w-full h-full'>
                            <Image
                                src='/images/bloxswaps-mascot.png'
                                priority
                                width={260}
                                height={250}
                                alt='bloxswaps-mascot'
                                className='object-cover scale-x-[-1]'
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
