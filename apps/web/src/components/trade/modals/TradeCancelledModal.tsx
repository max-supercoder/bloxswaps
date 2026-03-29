"use client";

import { TradeStatus } from "@bloxswaps/database";
import { Button } from "@heroui/react";
import { WarningCircleIcon } from "@phosphor-icons/react";
import { useTradeResultStore } from "@web/src/stores/tradeResult";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import ModalContainer from "../../ui/modals/ModalContainer";

export default function TradeCancelledModal() {
  const t = useTranslations("PAGES.TRADE.TRADE_RESULT");
  const endedTrade = useTradeResultStore((s) => s.endedTrade);
  const resultType = useTradeResultStore((s) => s.resultType);
  const clearTradeResult = useTradeResultStore((s) => s.clearTradeResult);

  const isOpen =
    (resultType === TradeStatus.CANCELLED ||
      resultType === TradeStatus.PARTIALLY_COMPLETED) &&
    endedTrade !== null;

  const isPartial = resultType === TradeStatus.PARTIALLY_COMPLETED;
  const reasonKey = endedTrade?.cancelReason ?? ("UNKNOWN" as const);

  const title = isPartial
    ? t("CANCELLED.PARTIALLY_COMPLETED_TITLE")
    : t("CANCELLED.TITLE");

  const subtitle = isPartial
    ? t("CANCELLED.PARTIALLY_COMPLETED_DESCRIPTION")
    : t("CANCELLED.DESCRIPTION");

  return (
    <ModalContainer
      backdrop="blur"
      classes="flex justify-center items-center relative max-w-max"
      isDismissable
      isDrawerOpened={isOpen}
      onClose={clearTradeResult}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="w-full min-[786px]:w-[440px] overflow-hidden rounded-[14px] border border-white/8 bg-[#0c0f18] shadow-xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start gap-3 px-6 pt-6 pb-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  delay: 0.1,
                  type: "spring",
                  stiffness: 250,
                  damping: 18,
                }}
                className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center shrink-0"
              >
                <WarningCircleIcon
                  size={22}
                  weight="fill"
                  className="text-amber-500"
                />
              </motion.div>

              <div className="flex-1 min-w-0">
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="text-white/90 text-sm font-semibold"
                >
                  {title}
                </motion.p>
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="text-white/30 text-xs mt-0.5"
                >
                  {subtitle}
                </motion.p>
              </div>
            </div>

            <div className="w-full h-px bg-white/5" />

            {/* Cancel Reason Card */}
            <div className="px-6 py-4">
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 }}
                className="rounded-[12px] border border-white/6 bg-white/2 p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-500/70">
                    {t("CANCELLED.REASON_LABEL")}
                  </span>
                </div>
                <p className="text-white/90 text-sm font-semibold leading-snug">
                  {t(`CANCEL_REASONS.${reasonKey}.TITLE`)}
                </p>
                <p className="text-white/40 text-xs mt-1.5 leading-relaxed">
                  {t(`CANCEL_REASONS.${reasonKey}.DESCRIPTION`)}
                </p>
              </motion.div>
            </div>

            <div className="w-full h-px bg-white/5" />

            {/* Footer */}
            <div className="px-6 py-4">
              <Button
                className="h-10 w-full rounded-[12px] border border-white/8 bg-white/6 text-sm font-semibold text-white/70 transition-colors hover:bg-white/10"
                variant="ghost"
                onPress={clearTradeResult}
              >
                {t("CANCELLED.GOT_IT")}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalContainer>
  );
}
