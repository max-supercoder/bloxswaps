"use client";

import { TradeStatus } from "@bloxswaps/database";
import { Button, Modal } from "@heroui/react";
import { WarningCircleIcon } from "@phosphor-icons/react";
import { useTradeResultStore } from "@web/src/stores/tradeResult";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";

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
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={(open) => {
          if (!open) clearTradeResult();
        }}
      >
        <Modal.Container size="md" placement="center">
          <Modal.Dialog className="rounded-[14px] border border-border shadow-xl">
            <Modal.CloseTrigger />
            <Modal.Header className="flex-row items-start gap-3 pr-10">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  delay: 0.1,
                  type: "spring",
                  stiffness: 250,
                  damping: 18,
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10"
              >
                <WarningCircleIcon
                  className="text-amber-500"
                  size={22}
                  weight="fill"
                />
              </motion.div>

              <div className="min-w-0 flex-1">
                <Modal.Heading>{title}</Modal.Heading>
                <p className="mt-0.5 text-xs text-white/30">{subtitle}</p>
              </div>
            </Modal.Header>

            <Modal.Body>
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 }}
                className="rounded-[12px] border border-white/6 bg-white/2 p-4"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-[10px] font-semibold tracking-wider uppercase text-amber-500/70">
                    {t("CANCELLED.REASON_LABEL")}
                  </span>
                </div>
                <p className="text-sm font-semibold leading-snug text-white/90">
                  {t(`CANCEL_REASONS.${reasonKey}.TITLE`)}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-white/40">
                  {t(`CANCEL_REASONS.${reasonKey}.DESCRIPTION`)}
                </p>
              </motion.div>
            </Modal.Body>

            <Modal.Footer>
              <Button fullWidth slot="close" variant="ghost">
                {t("CANCELLED.GOT_IT")}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
