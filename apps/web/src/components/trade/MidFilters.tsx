import { Button, Divider, ScrollShadow } from '@heroui/react';
import Logo3D from '@web/public/images/tradeArrows.png';
import Logo from '@web/src/components/icons/Logo';
import PriceSelector from '@web/src/components/trade/PriceSelector';
import RarityFilters from '@web/src/components/trade/RarityFilters';
import { DEFAULT_SORT_OPTION, useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { AnimatePresence } from 'framer-motion';
import { HelpCircle } from 'lucide-react';
import Image from 'next/image';
import { memo, useMemo } from 'react';
interface IMidFilters {
  startTradeLoading: boolean;
  onStartTrade: () => void;
}

function MidFilters({ onStartTrade, startTradeLoading }: IMidFilters) {
  const { setFilters, allReceiveItems } = useProductsStore();
  const { activeTrade } = useTradeStore();

  // Calculate the highest price from receive items
  const maxPrice = useMemo(() => {
    if (!allReceiveItems || allReceiveItems.length === 0) {
      return 100; // Default if no items
    }

    // Find the highest price
    const highestPrice =
      allReceiveItems.length > 0
        ? allReceiveItems.reduce((max, item) => {
            const price = item.currentPrices.sellPrice || 0;
            return price > max ? price : max;
          }, 0)
        : 0;

    // Round up to nearest 1 and add a 20% buffer
    return Math.ceil(highestPrice * 1.2);
  }, [allReceiveItems]);

  const handleResetFilters = () => {
    // Get current filters to preserve the send side
    const currentFilters = useProductsStore.getState().filters;

    setFilters({
      // Preserve send filters as we only want to reset receive side
      send: currentFilters.send,
      // Reset receive filters with proper maxPrice
      receive: {
        rarity: [],
        price: { min: 0, max: maxPrice },
        searchQuery: '',
        sortBy: DEFAULT_SORT_OPTION,
      },
    });
  };

  return (
    <div
      className="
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
      "
    >
      {/* Inner wrapper: also a flex column, uses full height */}
      <div className="flex flex-col h-full min-h-0">
        {/* Top Section */}
        <div className="flex flex-col gap-2.5 px-4 ">
          {!activeTrade ? (
            <Button
              aria-label="start trade"
              className="w-full bg-btn-grad rounded-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all"
              isLoading={startTradeLoading}
              onPress={onStartTrade}
            >
              <AnimatePresence mode="wait">
                {startTradeLoading ? (
                  <></>
                ) : (
                  <>
                    <Logo />
                    <div className="text-white text-[13px] leading-4 font-semibold ">
                      Start Trade
                    </div>
                  </>
                )}
              </AnimatePresence>
            </Button>
          ) : (
            <></>
          )}

          <div className="w-full px-[15px] py-2.5 bg-grad-1 shadow-custom rounded-md justify-between items-center flex">
            <div className="flex-col justify-start items-start inline-flex gap-0.5">
              <p className="text-white text-[15px] leading-4 font-bold ">$0.00</p>
              <div className="justify-center items-center gap-1.5 inline-flex">
                <p className="text-white text-xs leading-3 font-medium ">Needed for trade</p>
                <HelpCircle height={12.6} width={12.6} />
              </div>
            </div>
            <Image alt="logo-3d" height={40} src={Logo3D} width={40} />
          </div>
        </div>

        {/* Filters Heading + Divider */}
        <div className="mt-5 flex items-center justify-between px-4 ">
          <p className="text-white text-xs font-bold ">Filter Items</p>
          <Button
            className="px-[5px] py-[5px] min-w-[46px] h-fit bg-dark-red rounded-[3px] flex gap-1.5 justify-center items-center"
            onPress={handleResetFilters}
          >
            <p className="text-white text-[10px] leading-3 font-semibold ">Reset</p>
          </Button>
        </div>

        <div className="w-full px-4">
          <Divider className="mt-2.5 w-full border-[#161A26] h-[0.5px] rounded-md" />
        </div>

        <div className="w-full px-3             mt-4">
          <PriceSelector highestPrice={maxPrice} isRight={true} />
        </div>

        {/* SCROLLABLE AREA for the Rarity Filters */}
        <ScrollShadow hideScrollBar className="flex-1 min-h-0 px-3 pb-1">
          <RarityFilters isRight={true} />
        </ScrollShadow>

        {/* 
        <div className="mt-auto bg-transparent w-full relative bg-gradient-to-t from-[#D7030852] to-transparent">
          <div className="h-full w-full">
            <Image
              priority
              alt="bloxswaps-logo"
              className="object-cover w-[50%] min-[912px]:max-h-28 min-[912px]:w-[80%] m-auto"
              height={26}
              src="/svg/Logo.svg"
              width={110}
            />
            <div className="overflow-clip w-full h-full">
              <Image
                priority
                alt="bloxswaps-mascot"
                className="object-cover scale-x-[-1]"
                height={250}
                src="/images/bloxswaps-mascot.png"
                width={260}
              />
            </div>
          </div>
        </div> */}
      </div>
    </div>
  );
}

export default memo(MidFilters);
