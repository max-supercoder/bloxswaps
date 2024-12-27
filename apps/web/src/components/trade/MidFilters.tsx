import { Button, Divider, useDisclosure } from '@nextui-org/react';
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
    <div className='min-[912px]:block hidden w-full h-[calc(100dvh-85px)] min-[912px]:h-[calc(100dvh-95px)] relative py-6 bg-[#0C0E15] rounded-md'>
      <div className='absolute bg-custom-radial h-20 w-20 top-0 left-[30%] rounded-full transform rotate-90'></div>

      <div className='max-h-[calc(100%-350px)] min-[912px]:max-h-[calc(100%-200px)] px-5'>
        <div className='w-full flex-col justify-start items-start gap-2.5 flex'>
          <Button
            aria-label='start trade'
            className='w-full py-[16px] bg-btn-grad rounded-md shadow justify-center items-center flex'
            variant='bordered'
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

        <div className='mt-5 w-full justify-between items-center flex '>
          <p className='text-white text-xs font-bold font-rubik'>
            Filter Items
          </p>
          <Button className='px-[5px] py-[5px] min-w-[46px] h-fit bg-dark-red rounded-[3px] justify-center items-center gap-1.5 flex'>
            <p className='text-white text-[10px] leading-3 font-semibold font-rubik'>
              Reset
            </p>
          </Button>
        </div>
        <Divider className='mt-2.5 w-full border-[#161A26] h-[0.5px] rounded-md' />

        <PriceSelector highestPrice={100} />

        <div className='scrollbar-hide overflow-y-scroll w-full h-[calc(100%-450px)]'>
          <RarityFilters />

        </div>
      </div>
      <div className='absolute bottom-0 left-0 w-full max-h-52 bg-transparent'>
        <Image
          src='/svg/Logo.svg'
          priority
          width={110}
          height={26}
          alt='bloxswaps-logo'
          className='object-cover w-[50%] min-[912px]:h-full min-[912px]:w-[80%] m-auto'
        />
        <div className='bg-gradient-to-t from-[#D7030852] to-transparent overflow-clip w-full h-full'>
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
  );
}
