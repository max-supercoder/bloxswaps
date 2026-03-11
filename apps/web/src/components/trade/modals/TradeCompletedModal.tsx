"use client";

import { TradeRole, TradeStatus } from "@bloxswaps/database";
import { Button } from "@heroui/react";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeResultStore } from "@web/src/stores/tradeResult";
import Decimal from "decimal.js";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import CoinIcon from "../../ui/icons/CoinIcon";
import ModalContainer from "../../ui/modals/ModalContainer";
import { formatNumber } from "./shared";
import { ItemSection, type TradeItemWithMeta } from "./TradeItems";

export default function TradeCompletedModal() {
  const t = useTranslations("PAGES.TRADE.TRADE_RESULT");
  const endedTrade = useTradeResultStore((s) => s.endedTrade);
  const resultType = useTradeResultStore((s) => s.resultType);
  const clearTradeResult = useTradeResultStore((s) => s.clearTradeResult);
  const allItems = useProductsStore((s) => s.allItems);

  const isOpen = resultType === TradeStatus.COMPLETED && endedTrade !== null;

  const { giveItems, receiveItems, giveValue, receiveValue, netValue } =
    useMemo(() => {
      if (!endedTrade) {
        return {
          giveItems: [] as TradeItemWithMeta[],
          receiveItems: [] as TradeItemWithMeta[],
          giveValue: 0,
          receiveValue: 0,
          netValue: 0,
        };
      }

      const allTradeItems: TradeItemWithMeta[] = (
        endedTrade.botTrades ?? []
      ).flatMap((bt) =>
        bt.items.map((item) => {
          const details = allItems.find((i) => i.id === item.itemDetailsId);

          return {
            ...item,
            displayName: details?.displayName || "Unknown Item",
            image: details?.image ?? "",
            rarity: details?.rarity ?? "COMMON",
            chroma: details?.chroma ?? false,
          };
        }),
      );

      const give = allTradeItems
        .filter((i) => i.tradeRole === TradeRole.USER)
        .sort((a, b) => Number(b.price.buyPrice) - Number(a.price.buyPrice));
      const receive = allTradeItems
        .filter((i) => i.tradeRole === TradeRole.APP)
        .sort((a, b) => Number(b.price.sellPrice) - Number(a.price.sellPrice));

      const gv = give.reduce(
        (acc, i) => acc + Number(i.price.buyPrice) * i.quantity,
        0,
      );
      const rv = receive.reduce(
        (acc, i) => acc + Number(i.price.sellPrice) * i.quantity,
        0,
      );

      return {
        giveItems: give,
        receiveItems: receive,
        giveValue: gv,
        receiveValue: rv,
        netValue: new Decimal(endedTrade.userItemsValue ?? gv)
          .minus(new Decimal(endedTrade.appItemsValue ?? rv))
          .toNumber(),
      };
    }, [endedTrade, allItems]);

  const totalGive = giveItems.reduce((a, i) => a + i.quantity, 0);
  const totalReceive = receiveItems.reduce((a, i) => a + i.quantity, 0);
  const isNetPositive = netValue >= 0;

  return (
    <ModalContainer
      backdrop="blur"
      classes="flex justify-center items-center relative max-w-max"
      hideCloseButton
      isDismissable
      isDrawerOpened={isOpen}
      onClose={clearTradeResult}
      onOpenChange={clearTradeResult}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="w-full min-[786px]:w-[440px] bg-[#0c0f18] border border-white/8 rounded-xl overflow-hidden flex flex-col max-h-[85dvh]"
          >
            {/* Success Header */}
            <div className="relative px-5 pt-6 pb-4 flex flex-col items-center text-center overflow-hidden">
              {/* Emerald glow */}
              <motion.div
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-emerald-500/10 blur-3xl"
                animate={{ opacity: [0.2, 0.4, 0.2] }}
                transition={{ repeat: 2, duration: 1.8, ease: "easeInOut" }}
              />

              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  delay: 0.1,
                  type: "spring",
                  stiffness: 200,
                  damping: 15,
                }}
                className="relative w-12 h-12 rounded-full bg-emerald-500/15 flex items-center justify-center mb-3"
              >
                <CheckCircleIcon
                  size={28}
                  weight="fill"
                  className="text-emerald-400"
                />
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="text-white/90 text-sm font-semibold"
              >
                {t("COMPLETED.TITLE")}
              </motion.p>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="text-white/30 text-xs mt-1"
              >
                {t("COMPLETED.DESCRIPTION")}
              </motion.p>
            </div>

            <div className="w-full h-px bg-white/5" />

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 min-h-0 space-y-3">
              {/* Value Summary */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="grid grid-cols-3 bg-white/2 rounded-lg border border-white/6 p-3 gap-2"
              >
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">
                    {t("COMPLETED.YOU_GAVE")}
                  </span>
                  <div className="flex items-center gap-1 mt-1.5">
                    <CoinIcon className="w-3.5 h-3.5" />
                    <span className="text-xs font-medium text-white/70">
                      {formatNumber(giveValue)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-center border-x border-white/6">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    {t("COMPLETED.NET_VALUE")}
                  </span>
                  <div className="flex items-center gap-1 mt-1.5">
                    <CoinIcon className="w-3.5 h-3.5" />
                    <span
                      className={`text-xs font-bold ${isNetPositive ? "text-emerald-400" : "text-[#EA384D]"}`}
                    >
                      {isNetPositive ? "+" : ""}
                      {formatNumber(netValue)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#EA384D]">
                    {t("COMPLETED.YOU_RECEIVED")}
                  </span>
                  <div className="flex items-center gap-1 mt-1.5">
                    <CoinIcon className="w-3.5 h-3.5" />
                    <span className="text-xs font-medium text-white/70">
                      {formatNumber(receiveValue)}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Item Sections */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
              >
                <ItemSection
                  items={giveItems}
                  label={t("COMPLETED.YOU_GAVE").toUpperCase()}
                  count={totalGive}
                  totalValue={giveValue}
                  tradeRole={TradeRole.USER}
                  emptyLabel={t("COMPLETED.NO_ITEMS")}
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <ItemSection
                  items={receiveItems}
                  label={t("COMPLETED.YOU_RECEIVED").toUpperCase()}
                  count={totalReceive}
                  totalValue={receiveValue}
                  tradeRole={TradeRole.APP}
                  emptyLabel={t("COMPLETED.NO_ITEMS")}
                />
              </motion.div>
            </div>

            <div className="w-full h-px bg-white/5" />

            {/* Footer */}
            <div className="px-5 py-3">
              <Button
                className="w-full h-10 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold rounded-lg transition-colors"
                variant="solid"
                onPress={clearTradeResult}
              >
                {t("COMPLETED.DONE")}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </ModalContainer>
  );
}
