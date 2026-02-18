import { Button, Divider, ScrollShadow, cn } from "@heroui/react";
import CooldownCircle from "@web/src/components/trade/CooldownCircle";
import RarityFilter from "@web/src/components/trade/filters/CheckboxFilters/RarityFilter";
import PriceSelector from "@web/src/components/trade/filters/PriceSelector";
import Logo from "@web/src/components/ui/icons/Logo";
import { useCartStore } from "@web/src/stores/cart";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTradeStore } from "@web/src/stores/trade";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { memo, useMemo } from "react";
import { ImEnter } from "react-icons/im";
import MidTradeCalculation from "../MidTradeCalculations";
import TypeFilter from "./CheckboxFilters/TypeFilter";
import ResetFiltersButton from "./ResetFiltersButton";

interface IMidFilters {
  startTradeLoading: boolean;
  cancelCooldownRemainingSeconds: number | null;
  cancelCooldownInitialSeconds: number | null;
  onStartTrade: () => void;
  onJoinTradeLobbyModalOpen: () => void;
}

function MidFilters({
  onStartTrade,
  startTradeLoading,
  cancelCooldownRemainingSeconds,
  cancelCooldownInitialSeconds,
  onJoinTradeLobbyModalOpen,
}: IMidFilters) {
  const t = useTranslations();
  const { selectedReceiveItems, selectedSendItems } = useCartStore();
  const { activeTrade } = useTradeStore();
  const isCooldownActive = cancelCooldownRemainingSeconds != null;

  const shouldShowTradeCalculations = useMemo(() => {
    return (
      // if there is no active trade and the user has selected items
      !activeTrade && (selectedReceiveItems.length > 0 || selectedSendItems.length > 0)
    );
  }, [activeTrade, selectedReceiveItems, selectedSendItems]);

  return (
    <motion.div
      key="DesktopMidFilters"
      initial={{ opacity: 0, translateY: 100 }}
      animate={{ opacity: 1, translateY: 0 }}
      exit={{ opacity: 0, translateY: 100 }}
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
              className={cn(
                "w-full bg-btn-grad rounded-md justify-center items-center flex border-roblox border-1 shadow-lg hover:shadow-[#D31027] transition-all",
                isCooldownActive && "opacity-60 saturate-75 cursor-not-allowed",
              )}
              isDisabled={isCooldownActive}
              isLoading={startTradeLoading}
              onPress={onStartTrade}
            >
              <AnimatePresence mode="wait">
                {!startTradeLoading && (
                  <>
                    {isCooldownActive ? (
                      <CooldownCircle
                        className="mr-1"
                        seconds={cancelCooldownRemainingSeconds ?? 0}
                        size={30}
                        strokeWidth={3}
                        totalSeconds={
                          cancelCooldownInitialSeconds ?? cancelCooldownRemainingSeconds ?? 1
                        }
                      />
                    ) : (
                      <Logo />
                    )}
                    <div className="text-white text-[13px] leading-4 font-semibold ">
                      {t("COMMON.START_TRADE")}
                    </div>
                  </>
                )}
              </AnimatePresence>
            </Button>
          )}

          {/* Join Trade Lobby Button */}
          {activeTrade && (
            <Button
              aria-label="join trade lobby"
              className="w-full bg-linear-to-r from-emerald-600 to-green-500 rounded-md justify-center items-center flex border-emerald-400 border-1 shadow-lg hover:shadow-emerald-600/50 transition-all"
              onPress={onJoinTradeLobbyModalOpen}
            >
              <ImEnter className="text-white mr-1" size={14} />
              <div className="text-white text-[13px] leading-4 font-semibold">
                {t("PAGES.TRADE.COMMON.JOIN_LOBBY")}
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
                type: "spring",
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
            <p className="text-white text-xs font-bold ">{t("PAGES.TRADE.FILTERS.TITLE")}</p>
          </div>

          <div className="w-full px-4">
            <Divider className="mt-2.5 w-full border-[#161A26] h-[0.5px] rounded-md" />
          </div>

          <div className="w-full px-3 mt-4">
            <PriceSelector
              highestPrice={useProductFiltersStore((state) => state.receiveHighestPrice)}
              lowestPrice={useProductFiltersStore((state) => state.receiveLowestPrice)}
              isRight={true}
            />
          </div>

          {/* SCROLLABLE AREA for the Rarity Filters */}
          <ScrollShadow hideScrollBar className="min-h-0 px-3 pb-1 flex-1">
            <TypeFilter isRight={true} />

            <RarityFilter isRight={true} />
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
    </motion.div>
  );
}

export default memo(MidFilters);
