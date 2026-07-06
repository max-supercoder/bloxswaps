import {
  Button,
  cn,
  Popover,
  PopoverContent,
  ScrollShadow,
  Spinner,
} from "@heroui/react";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import RarityFilter from "@web/src/components/trade/filters/CheckboxFilters/RarityFilter";
import SeasonFilter from "@web/src/components/trade/filters/CheckboxFilters/SeasonFilter";
import PriceSelector from "@web/src/components/trade/filters/PriceSelector";
import { BorderGlow } from "@web/src/components/ui/common/BorderGlow";
import GlareSweep from "@web/src/components/ui/common/GlareSweep";
import Logo from "@web/src/components/ui/icons/Logo";
import { useCartStore } from "@web/src/stores/cart";
import { useFavoritesStore } from "@web/src/stores/favorites";
import { useProductFiltersStore } from "@web/src/stores/productFilters";
import { useTradeStore } from "@web/src/stores/trade";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo, useState } from "react";
import { ImEnter } from "react-icons/im";
import MidTradeCalculation from "../MidTradeCalculations";
import TypeFilter from "./CheckboxFilters/TypeFilter";

function formatCooldownLabel(seconds: number) {
  const safe = Math.max(0, Math.ceil(seconds));
  return `${safe} ${safe === 1 ? "second" : "seconds"} left`;
}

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
  const resetFilters = useProductFiltersStore((state) => state.resetFilters);
  const setShowFavoritesOnly = useFavoritesStore(
    (state) => state.setShowFavoritesOnly,
  );
  const isCooldownActive = cancelCooldownRemainingSeconds != null;
  const [isResetPopoverOpen, setIsResetPopoverOpen] = useState(false);

  const handleResetAll = useCallback(() => {
    resetFilters("APP");
    resetFilters("USER");
    setShowFavoritesOnly("send", false);
    setShowFavoritesOnly("receive", false);
    setIsResetPopoverOpen(false);
  }, [resetFilters, setShowFavoritesOnly]);

  const shouldShowTradeCalculations = useMemo(() => {
    return (
      // if there is no active trade and the user has selected items
      !activeTrade &&
      (selectedReceiveItems.length > 0 || selectedSendItems.length > 0)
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
                "w-full rounded-md justify-center items-center flex transition-all",
                // Outer gradient border ring (mirrors HeroSection CTA)
                "before:absolute before:inset-0 before:rounded-md before:-z-10",
                "before:bg-linear-to-tl/srgb before:from-[#D31027] before:via-[#D31027] before:via-50% before:to-[#f87f8d] before:shadow-lg",
                // Inner gradient fill
                "after:absolute after:inset-px after:rounded-md after:-z-5",
                "after:bg-linear-[94deg] after:from-[#D31027] after:to-accent after:inset-shadow-2xs/5",
                "relative z-10",
                "text-white font-bold text-sm tracking-wide cursor-pointer",
                "hover:before:opacity-75",
                isCooldownActive && "opacity-60 saturate-75 cursor-not-allowed",
              )}
              isDisabled={isCooldownActive}
              isPending={startTradeLoading}
              onPress={onStartTrade}
            >
              {!isCooldownActive && <GlareSweep />}
              {isCooldownActive ? (
                <BorderGlow
                  progress={
                    (cancelCooldownRemainingSeconds ?? 0) /
                    Math.max(
                      cancelCooldownInitialSeconds ??
                        cancelCooldownRemainingSeconds ??
                        1,
                      1,
                    )
                  }
                />
              ) : null}
              <AnimatePresence mode="wait">
                {startTradeLoading ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <>
                    {!isCooldownActive && <Logo />}
                    <div className="text-white text-sm leading-4 font-bold tracking-wide">
                      {isCooldownActive
                        ? formatCooldownLabel(
                            cancelCooldownRemainingSeconds ?? 0,
                          )
                        : t("COMMON.START_TRADE")}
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
          <div className="w-full px-3.5">
            <PriceSelector
              highestPrice={useProductFiltersStore(
                (state) => state.receiveHighestPrice,
              )}
              lowestPrice={useProductFiltersStore(
                (state) => state.receiveLowestPrice,
              )}
              isRight={true}
            />
          </div>

          {/* Type filter icons — always visible above scroll */}
          <div className="w-full px-3.5">
            <TypeFilter isRight={true} />
          </div>

          <ScrollShadow hideScrollBar className="min-h-0 px-3.5 pb-1 flex-1">
            <RarityFilter isRight={true} />
            <SeasonFilter isRight={true} />
          </ScrollShadow>
        </motion.div>

        {/* Bottom divider + reset */}
        <div className="px-3.5 pb-3">
          <div className="w-full h-px bg-white/5 mb-2.5" />
          <Popover
            isOpen={isResetPopoverOpen}
            onOpenChange={setIsResetPopoverOpen}
          >
            <Button className="rounded-lg flex justify-center items-center mb-4 w-full bg-white/5 border border-white/8 text-white/60 hover:text-white hover:bg-white/8 transition-all text-xs font-medium tracking-wide">
              <ArrowCounterClockwiseIcon size={13} />
              {t("PAGES.TRADE.COMMON.RESET_FILTERS")}
            </Button>
            <PopoverContent
              placement="top"
              className="rounded-lg border border-white/10 bg-overlay p-3 shadow-xl"
            >
              <div className="flex flex-col gap-2">
                <p className="text-white/60 text-xs text-center">
                  {t("PAGES.TRADE.FILTERS.RESET_ALL_WARNING")}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    className="flex-1 bg-white/5 border border-white/8 text-white/60 hover:text-white text-xs"
                    onPress={() => setIsResetPopoverOpen(false)}
                  >
                    {t("COMMON.CANCEL")}
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-linear-to-r from-[#D31027] to-accent border border-white/10 text-white text-xs"
                    onPress={handleResetAll}
                  >
                    {t("COMMON.CONFIRM")}
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </motion.div>
  );
}

export default memo(MidFilters);
