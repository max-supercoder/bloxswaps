import {
  Button,
  Divider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollShadow,
} from '@heroui/react';
import PriceSelector from '@web/src/components/trade/filters/PriceSelector';
import RarityFilters from '@web/src/components/trade/filters/RarityFilters';
import Logo from '@web/src/components/ui/icons/Logo';
import { useProductsStore } from '@web/src/stores/products';
import { useTradeStore } from '@web/src/stores/trade';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { memo, useMemo, useState } from 'react';
import { ImEnter } from 'react-icons/im';
import MidTradeCalculation from '../MidTradeCalculations';
import ResetFiltersButton from './ResetFiltersButton';

interface IMidFilters {
  startTradeLoading: boolean;
  onStartTrade: () => void;
  cancelTradeLoading: boolean;
  onCancelTrade: () => void;
  onJoinTradeLobbyModalOpen: () => void;
}

function MidFilters({
  onStartTrade,
  startTradeLoading,
  onCancelTrade,
  cancelTradeLoading,
  onJoinTradeLobbyModalOpen,
}: IMidFilters) {
  const t = useTranslations();
  const {
    setFilters,
    selectedReceiveItems,
    selectedSendItems,
    clearSelectedReceiveItems,
    clearSelectedSendItems,
    resetFilters,
  } = useProductsStore();
  const { activeTrade } = useTradeStore();
  const [isCancelPopoverOpen, setIsCancelPopoverOpen] = useState(false);

  const shouldShowTradeCalculations = useMemo(() => {
    return (
      // if there is no active trade and the user has selected items
      !activeTrade && (selectedReceiveItems.length > 0 || selectedSendItems.length > 0)
    );
  }, [activeTrade, selectedReceiveItems, selectedSendItems]);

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
          {/* Start Trade Button will only show if there is no active trade */}
          {!activeTrade && (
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
                      {t('PAGES.TRADE.COMMON.START_TRADE')}
                    </div>
                  </>
                )}
              </AnimatePresence>
            </Button>
          )}

          {/* Cancel Trade Button will only show if there is an active trade */}
          {activeTrade && (
            <Popover
              showArrow
              backdrop="blur"
              classNames={{
                content:
                  'bg-[#171b2d] border border-gray-700 rounded-2xl overflow-hidden shadow-xl max-w-[300px]',
                base: 'z-50',
                arrow: 'border-gray-700',
              }}
              isOpen={isCancelPopoverOpen}
              motionProps={{
                variants: {
                  enter: {
                    y: 0,
                    opacity: 1,
                    scale: 1,
                    transition: {
                      duration: 0.2,
                      ease: 'easeOut',
                    },
                  },
                  exit: {
                    y: -5,
                    opacity: 0,
                    scale: 0.97,
                    transition: {
                      duration: 0.15,
                      ease: 'easeIn',
                    },
                  },
                },
                initial: 'exit',
                animate: 'enter',
                exit: 'exit',
              }}
              offset={8}
              onOpenChange={setIsCancelPopoverOpen}
            >
              <PopoverTrigger>
                <Button
                  aria-label="cancel trade"
                  className="w-full saturate-0 bg-btn-grad rounded-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all"
                  isLoading={cancelTradeLoading}
                >
                  <XCircle size={14} />
                  {t('PAGES.TRADE.COMMON.CANCEL_TRADE')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="bg-black/70">
                <div className="flex flex-col">
                  {/* Header with gradient background */}
                  <div className="flex items-center justify-between p-2.5 rounded-t-xl border-b border-gray-800">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="text-" size={16} />
                      <p className="text-sm text-white font-bold">
                        {t('PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.TITLE')}
                      </p>
                    </div>
                    <Button
                      isIconOnly
                      className="text-gray-400 bg-transparent hover:bg-white/10 h-6 w-6 min-w-0 p-0"
                      radius="full"
                      size="sm"
                      variant="light"
                      onPress={() => setIsCancelPopoverOpen(false)}
                    >
                      <X size={14} />
                    </Button>
                  </div>

                  {/* Body with subtle background */}
                  <div className="p-3 bg-gradient-to-b from-gray-800/20 to-transparent">
                    <p className="text-gray-300 text-xs leading-relaxed">
                      {t('PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.DESCRIPTION')}
                    </p>
                  </div>

                  {/* Footer with action buttons */}
                  <div className="flex justify-end gap-2 p-2.5 border-t border-gray-800">
                    <Button
                      className="px-2.5 py-0.5 h-7 min-h-0 bg-btn-grad saturate-0 hover:to-black text-white text-xs font-medium"
                      radius="sm"
                      size="sm"
                      variant="flat"
                      onPress={() => setIsCancelPopoverOpen(false)}
                    >
                      {t('COMMON.KEEP')}
                    </Button>
                    <Button
                      className="px-2.5 py-0.5 h-7 min-h-0 font-medium text-xs bg-btn-grad hover:to-red-600"
                      isLoading={cancelTradeLoading}
                      radius="sm"
                      size="sm"
                      variant="solid"
                      onPress={() => {
                        onCancelTrade();
                        setIsCancelPopoverOpen(false);
                        clearSelectedReceiveItems();
                        clearSelectedSendItems();
                      }}
                    >
                      {t('PAGES.TRADE.CANCEL.CONFIRM_CANCELLATION.TITLE')}
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          {/* Join Trade Lobby Button */}
          {activeTrade && (
            <Button
              aria-label="join trade lobby"
              className="w-full bg-gradient-to-r from-emerald-600 to-green-500 rounded-md justify-center items-center flex border-emerald-400 border-1 shadow-lg hover:shadow-emerald-600/50 transition-all"
              onPress={onJoinTradeLobbyModalOpen}
            >
              <ImEnter className="text-white mr-1" size={14} />
              <div className="text-white text-[13px] leading-4 font-semibold">
                {t('PAGES.TRADE.COMMON.JOIN_LOBBY')}
              </div>
            </Button>
          )}
        </div>

        {/* Trade Calculations */}
        <AnimatePresence mode="popLayout">
          {shouldShowTradeCalculations ? (
            <motion.div
              layout
              animate={{ opacity: 1, y: 0 }}
              className="w-full h-16 px-4 mt-2"
              exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
              initial={{ opacity: 0, y: -20 }}
              transition={{
                type: 'spring',
                stiffness: 300,
                damping: 20,
              }}
            >
              <MidTradeCalculation />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Wrap filters in motion.div with layout prop */}
        <motion.div layout className="flex flex-col flex-1 min-h-0">
          {/* Filters Heading + Divider */}
          <div className="mt-5 flex items-center justify-between px-4 ">
            <p className="text-white text-xs font-bold ">{t('PAGES.TRADE.FILTERS.TITLE')}</p>
          </div>

          <div className="w-full px-4">
            <Divider className="mt-2.5 w-full border-[#161A26] h-[0.5px] rounded-md" />
          </div>

          <div className="w-full px-3 mt-4">
            <PriceSelector
              highestPrice={useProductsStore((state) => state.receiveHighestPrice)}
              isRight={true}
            />
          </div>

          {/* SCROLLABLE AREA for the Rarity Filters */}
          <ScrollShadow hideScrollBar className="flex-1 min-h-0 px-3 pb-1">
            <RarityFilters isRight={true} />
          </ScrollShadow>
        </motion.div>

        <div className="px-4">
          <ResetFiltersButton />
        </div>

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
