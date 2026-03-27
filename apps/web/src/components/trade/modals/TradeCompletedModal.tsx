"use client";

import { TradeRole, TradeStatus } from "@bloxswaps/database";
import { Button } from "@heroui/react";
import { CheckCircleIcon } from "@phosphor-icons/react";
import { useProductsStore } from "@web/src/stores/products";
import { useTradeResultStore } from "@web/src/stores/tradeResult";
import Decimal from "decimal.js";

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
    >
      {isOpen && (
        <div className="w-full min-[786px]:w-[440px] max-h-[85dvh] overflow-hidden rounded-[14px] border border-white/8 bg-[#0c0f18] shadow-xl flex flex-col">
          {/* Success Header */}
          <div className="relative flex flex-col items-center overflow-hidden px-6 pt-6 pb-4 text-center">
            {/* Emerald glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-emerald-500/10 blur-3xl" />

            <div className="relative w-12 h-12 rounded-full bg-emerald-500/15 flex items-center justify-center mb-3 animate-fade-scale-in">
              <CheckCircleIcon
                size={28}
                weight="fill"
                className="text-emerald-400"
              />
            </div>

            <p className="text-white/90 text-sm font-semibold">
              {t("COMPLETED.TITLE")}
            </p>
            <p className="text-white/60 text-xs mt-1">
              {t("COMPLETED.DESCRIPTION")}
            </p>
          </div>

          <div className="w-full h-px bg-white/5" />

          {/* Scrollable Content */}
          <div className="flex-1 min-h-0 space-y-3 overflow-y-auto px-6 py-4">
            {/* Value Summary */}
            <div className="grid grid-cols-3 gap-2 rounded-[12px] border border-white/6 bg-white/2 p-3">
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
            </div>

            {/* Item Sections */}
            <div>
              <ItemSection
                items={giveItems}
                label={t("COMPLETED.YOU_GAVE").toUpperCase()}
                count={totalGive}
                totalValue={giveValue}
                tradeRole={TradeRole.USER}
                emptyLabel={t("COMPLETED.NO_ITEMS")}
              />
            </div>

            <div>
              <ItemSection
                items={receiveItems}
                label={t("COMPLETED.YOU_RECEIVED").toUpperCase()}
                count={totalReceive}
                totalValue={receiveValue}
                tradeRole={TradeRole.APP}
                emptyLabel={t("COMPLETED.NO_ITEMS")}
              />
            </div>
          </div>

          <div className="w-full h-px bg-white/5" />

          {/* Footer */}
          <div className="px-6 py-4">
            <Button
              className="h-10 w-full rounded-[12px] bg-emerald-500 text-sm font-semibold text-white transition-colors hover:bg-emerald-400"
              variant="primary"
              onPress={clearTradeResult}
            >
              {t("COMPLETED.DONE")}
            </Button>
          </div>
        </div>
      )}
    </ModalContainer>
  );
}
