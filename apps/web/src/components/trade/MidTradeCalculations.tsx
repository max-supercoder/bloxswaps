import { Tooltip } from "@heroui/react";
import { Question as QuestionIcon } from "@phosphor-icons/react";
import Logo3D from "@web/public/images/tradeArrows.png";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useTradeCalculations } from "@web/src/hooks/trade/useTradeCalculations";
import type Decimal from "decimal.js";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import AnimatedNumber from "../ui/common/AnimatedNumber";

interface TooltipContentProps {
  siteBalance: number;
  amountNeeded: Decimal;
  giveItemsValue: Decimal;
  receiveItemsValue: Decimal;
  netTradeValue: Decimal;
  siteBalanceAfterTrade: Decimal;
}

const TooltipContent = ({
  siteBalance,
  amountNeeded,
  giveItemsValue,
  receiveItemsValue,
  netTradeValue,
  siteBalanceAfterTrade,
}: TooltipContentProps) => {
  const t = useTranslations();
  const isTradeEligible = amountNeeded.isZero();
  const netValueColor = netTradeValue.isPositive()
    ? "text-green-400"
    : netTradeValue.isNegative()
      ? "text-red-400"
      : "text-gray-400";

  return (
    <div className="flex flex-col gap-2 p-3 text-xs text-white/80 rounded-lg w-64">
      {/* Items Values */}
      <div className="flex justify-between items-center gap-2">
        <span className="text-white/50">
          {t("PAGES.TRADE.TRADE_CALCULATIONS.YOUR_OFFER")}:
        </span>
        <span className="font-semibold flex items-center gap-1 text-white/90">
          <CoinIcon />
          {giveItemsValue.toFixed(2)}
        </span>
      </div>
      <div className="flex justify-between items-center gap-2">
        <span className="text-white/50">
          {t("PAGES.TRADE.TRADE_CALCULATIONS.YOU_RECEIVE")}:
        </span>
        <span className="font-semibold flex items-center gap-1 text-white/90">
          <CoinIcon />
          {receiveItemsValue.toFixed(2)}
        </span>
      </div>

      {/* Net Trade Value */}
      <div
        className={`flex justify-between items-center gap-2 ${netValueColor}`}
      >
        <span>
          {t("PAGES.TRADE.COMMON.NET_ITEMS_VALUE", { abbreviated: "false" })}
        </span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon />
          {netTradeValue.isPositive() ? "+" : ""}
          {netTradeValue.toFixed(2)}
        </span>
      </div>

      <div className="w-full h-px bg-linear-to-r from-transparent via-white/10 to-transparent my-0.5" />

      {/* Balance Info */}
      <div className="flex justify-between items-center gap-2">
        <span className="text-white/50">
          {t("PAGES.TRADE.TRADE_CALCULATIONS.CURRENT_BALANCE")}:
        </span>
        <span className="font-semibold flex items-center gap-1 text-white/90">
          <CoinIcon />
          {siteBalance.toFixed(2)}
        </span>
      </div>

      {/* Outcome */}
      {isTradeEligible ? (
        <div className="flex justify-between items-center gap-2 text-emerald-400">
          <span>{t("PAGES.TRADE.TRADE_CALCULATIONS.BALANCE_AFTER")}:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon />
            {siteBalanceAfterTrade.toFixed(2)}
          </span>
        </div>
      ) : (
        <div className="flex justify-between items-center gap-2 text-red-400">
          <span>{t("PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED")}:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon />
            {amountNeeded.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
};

export default function MidTradeCalculation() {
  const t = useTranslations();
  const {
    siteBalance,
    giveItemsValue,
    receiveItemsValue,
    netTradeValue,
    siteBalanceAfterTrade,
    amountNeeded,
  } = useTradeCalculations();

  const isTradeEligible = useMemo(() => amountNeeded.isZero(), [amountNeeded]);

  const displayValue = useMemo(() => {
    return isTradeEligible ? siteBalanceAfterTrade : amountNeeded;
  }, [isTradeEligible, siteBalanceAfterTrade, amountNeeded]);

  const labelText = useMemo(() => {
    return isTradeEligible
      ? t("PAGES.TRADE.TRADE_CALCULATIONS.BALANCE_AFTER")
      : t("PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED");
  }, [isTradeEligible, t]);

  return (
    <Tooltip delay={0}>
      <Tooltip.Trigger
        render={(props) => (
          <button
            {...props}
            type="button"
            className="flex h-full w-full cursor-pointer items-center justify-between rounded-lg border border-white/6 bg-white/2 px-4 py-2.5 text-start transition-colors hover:border-white/10"
          >
            <div className="flex items-center gap-3">
              <div className="inline-flex flex-col items-start gap-0.5">
                <AnimatedNumber
                  className="flex gap-2"
                  prefix={<CoinIcon />}
                  value={displayValue.toNumber()}
                />
                <div className="inline-flex items-center gap-1.5">
                  <p className="text-xs leading-3 font-medium text-white/50">
                    {labelText}
                  </p>
                  <QuestionIcon
                    className="text-white/30"
                    height={12}
                    width={12}
                  />
                </div>
              </div>
            </div>

            <Image
              alt="logo-3d"
              className="opacity-80"
              height={36}
              src={Logo3D}
              width={36}
            />
          </button>
        )}
      />
      <Tooltip.Content placement="bottom" showArrow>
        <Tooltip.Arrow />
        <TooltipContent
          amountNeeded={amountNeeded}
          giveItemsValue={giveItemsValue}
          netTradeValue={netTradeValue}
          receiveItemsValue={receiveItemsValue}
          siteBalance={siteBalance}
          siteBalanceAfterTrade={siteBalanceAfterTrade}
        />
      </Tooltip.Content>
    </Tooltip>
  );
}
