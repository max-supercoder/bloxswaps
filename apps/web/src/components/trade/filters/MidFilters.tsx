import { Button, ScrollShadow, cn } from "@heroui/react";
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
        pt-4
        overflow-hidden
      "
    >
      <div className="flex flex-col h-full min-h-0 relative">
        {/* Top Section — consistent px-3.5 */}
        <div className="flex flex-col gap-2.5 px-3.5">
          {!activeTrade && (
            <Button
              aria-label="start trade"
              className={cn(
                "w-full rounded-lg justify-center items-center flex transition-colors",
                "bg-linear-to-r from-[#D31027] to-[#EA384D]",
                "border border-white/10",
                "hover:brightness-110",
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
                    <div className="text-white text-sm leading-4 font-bold tracking-wide">
                      {t("COMMON.START_TRADE")}
                    </div>
                  </>
                )}
              </AnimatePresence>
            </Button>
          )}

          {activeTrade && (
            <Button
              aria-label="join trade lobby"
              className="w-full bg-linear-to-r from-emerald-600 to-green-500 rounded-lg justify-center items-center flex border border-emerald-400/30 hover:brightness-110 transition-colors"
              onPress={onJoinTradeLobbyModalOpen}
            >
              <ImEnter className="text-white mr-1" size={14} />
              <div className="text-white text-sm leading-4 font-bold tracking-wide">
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
              className="w-full h-16 px-3.5 mt-2.5"
              exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
              initial={{ opacity: 0, y: -20 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              <MidTradeCalculation />
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Filters section */}
        <motion.div layout className="flex flex-col flex-1 min-h-0">
          {/* Section divider with label */}
          <div className="mt-4 px-3.5">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-linear-to-r from-transparent to-accent/15" />
              <p className="text-accent/40 text-[9px] font-bold uppercase tracking-[0.2em] shrink-0">{t("PAGES.TRADE.FILTERS.TITLE")}</p>
              <div className="h-px flex-1 bg-linear-to-l from-transparent to-accent/15" />
            </div>
          </div>

          <div className="w-full px-3.5 mt-2">
            <PriceSelector
              highestPrice={useProductFiltersStore((state) => state.receiveHighestPrice)}
              lowestPrice={useProductFiltersStore((state) => state.receiveLowestPrice)}
              isRight={true}
            />
          </div>

          {/* Type filter icons — always visible above scroll */}
          <div className="w-full px-3.5">
            <TypeFilter isRight={true} />
          </div>

          <ScrollShadow hideScrollBar className="min-h-0 px-3.5 pb-1 flex-1">
            <RarityFilter isRight={true} />
          </ScrollShadow>
        </motion.div>

        {/* Bottom divider + reset */}
        <div className="px-3.5 pb-3">
          <div className="w-full h-px bg-white/5 mb-2.5" />
          <ResetFiltersButton />
        </div>
      </div>
    </motion.div>
  );
}

export default memo(MidFilters);
