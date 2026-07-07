"use client";

import { TradeRole, TradeStatus } from "@bloxswaps/database";
import { Button, Modal } from "@heroui/react";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  StarIcon,
} from "@phosphor-icons/react";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeResultStore } from "@web/src/stores/tradeResult";
import Decimal from "decimal.js";
import { motion } from "motion/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import CoinIcon from "../../ui/icons/CoinIcon";
import { formatNumber } from "./shared";
import { ItemSection, type TradeItemWithMeta } from "./TradeItems";

function TrustpilotReviewBanner() {
  const t = useTranslations("PAGES.TRADE.TRADE_RESULT");

  return (
    <Link
      className="group flex items-center gap-3 rounded-lg border border-white/6 bg-[#00b67a]/5 px-3 py-2.5 transition-colors hover:border-[#00b67a]/30 hover:bg-[#00b67a]/10"
      href="https://www.trustpilot.com/evaluate/bloxswaps.com"
      rel="noopener noreferrer"
      target="_blank"
    >
      <div className="flex items-center gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: static 5-star row, fixed order
            key={i}
            className="flex h-4 w-4 items-center justify-center rounded-[3px] bg-[#00b67a]"
          >
            <StarIcon className="text-white" size={10} weight="fill" />
          </span>
        ))}
      </div>

      <div className="flex flex-1 flex-col leading-tight">
        <span className="text-xs font-semibold text-white">
          {t("COMPLETED.REVIEW_PROMPT")}
        </span>
        <span className="text-[11px] font-semibold text-[#00b67a] text-nowrap">
          {t("COMPLETED.REVIEW_CTA")}
        </span>
      </div>

      <ArrowRightIcon
        className="text-[#00b67a] transition-transform group-hover:translate-x-0.5 rtl:rotate-180"
        size={15}
        weight="bold"
      />
    </Link>
  );
}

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
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        variant="blur"
        onOpenChange={(open) => {
          if (!open) clearTradeResult();
        }}
      >
        <Modal.Container size="md" placement="center">
          <Modal.Dialog className="sm:max-w-[440px]">
            <Modal.CloseTrigger />
            <Modal.Header className="relative items-center overflow-hidden text-center">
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

              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Modal.Heading>{t("COMPLETED.TITLE")}</Modal.Heading>
              </motion.div>
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="text-white/60 text-xs mt-1"
              >
                {t("COMPLETED.DESCRIPTION")}
              </motion.p>
            </Modal.Header>

            <Modal.Body className="space-y-3">
              {/* Value Summary */}
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="grid grid-cols-3 gap-2 rounded-[12px] border border-white/6 bg-white/2 p-3"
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
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white/60">
                    {t("COMPLETED.NET_VALUE")}
                  </span>
                  <div className="flex items-center gap-1 mt-1.5">
                    <CoinIcon className="w-3.5 h-3.5" />
                    <span
                      className={`text-xs font-bold ${isNetPositive ? "text-emerald-400" : "text-accent"}`}
                    >
                      {isNetPositive ? "+" : ""}
                      {formatNumber(netValue)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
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
            </Modal.Body>

            <Modal.Footer className="flex flex-col gap-5">
              <TrustpilotReviewBanner />
              <Button
                fullWidth
                slot="close"
                variant="primary"
                className="bg-emerald-500 text-white hover:bg-emerald-400"
              >
                {t("COMPLETED.DONE")}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
