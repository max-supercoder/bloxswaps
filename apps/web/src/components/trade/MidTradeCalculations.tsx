import { Tooltip } from '@heroui/react';
import Logo3D from '@web/public/images/tradeArrows.png';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { useTradeCalculations } from '@web/src/hooks/useTradeCalculations';
import Decimal from 'decimal.js';
import { HelpCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useMemo } from 'react';
import AnimatedNumber from '../ui/common/AnimatedNumber';

interface TooltipContentProps {
  siteBalance: Decimal;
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
    ? 'text-green-400'
    : netTradeValue.isNegative()
      ? 'text-red-400'
      : 'text-gray-400';

  return (
    <div className="flex flex-col gap-1.5 p-2 text-xs text-white rounded shadow-lg w-60">
      {/* Items Values */}
      <div className="flex justify-between items-center gap-2">
        <span>{t('PAGES.TRADE.TRADE_CALCULATIONS.YOUR_OFFER')}:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {giveItemsValue.toFixed(2)}
        </span>
      </div>
      <div className="flex justify-between items-center gap-2">
        <span>{t('PAGES.TRADE.TRADE_CALCULATIONS.YOU_RECEIVE')}:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {receiveItemsValue.toFixed(2)}
        </span>
      </div>

      {/* Net Trade Value */}
      <div className={`flex justify-between items-center gap-2 ${netValueColor}`}>
        <span>{t('PAGES.TRADE.COMMON.NET_ITEMS_VALUE', { abbreviated: 'false' })}</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {/* Show + sign for positive values */}
          {netTradeValue.isPositive() ? '+' : ''}
          {netTradeValue.toFixed(2)}
        </span>
      </div>

      <hr className="border-gray-600 my-1" />

      {/* Balance Info */}
      <div className="flex justify-between items-center gap-2">
        <span>{t('PAGES.TRADE.TRADE_CALCULATIONS.CURRENT_BALANCE')}:</span>
        <span className="font-semibold flex items-center gap-1">
          <CoinIcon height={12} width={12} />
          {siteBalance.toFixed(2)}
        </span>
      </div>

      {/* Outcome */}
      {isTradeEligible ? (
        <div className="flex justify-between items-center gap-2 text-green-400">
          <span>{t('PAGES.TRADE.TRADE_CALCULATIONS.BALANCE_AFTER')}:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon height={12} width={12} />
            {siteBalanceAfterTrade.toFixed(2)}
          </span>
        </div>
      ) : (
        <div className="flex justify-between items-center gap-2 text-red-400">
          <span>{t('PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED')}:</span>
          <span className="font-semibold flex items-center gap-1">
            <CoinIcon height={12} width={12} />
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
      ? t('PAGES.TRADE.TRADE_CALCULATIONS.BALANCE_AFTER')
      : t('PAGES.TRADE.TRADE_CALCULATIONS.DEPOSIT_NEEDED');
  }, [isTradeEligible, t]);

  return (
    <Tooltip
      showArrow
      content={
        <TooltipContent
          amountNeeded={amountNeeded}
          giveItemsValue={giveItemsValue}
          netTradeValue={netTradeValue}
          receiveItemsValue={receiveItemsValue}
          siteBalance={siteBalance}
          siteBalanceAfterTrade={siteBalanceAfterTrade}
        />
      }
      placement="bottom"
    >
      <div className="w-full h-full px-[15px] py-2.5 bg-grad-1 shadow-custom rounded-md justify-between items-center flex">
        <div className="flex-col justify-start items-start inline-flex gap-0.5">
          <div className="flex items-center gap-2">
            <div className="text-white text-[15px] leading-4 font-bold flex text-center gap-2">
              <AnimatedNumber
                className="flex gap-2"
                prefix={<CoinIcon />}
                value={displayValue.toNumber()}
              />
            </div>
          </div>
          <div className="justify-center items-center gap-1.5 inline-flex">
            <p className="text-white text-xs leading-3 font-medium ">{labelText}</p>
            <HelpCircle height={12.6} width={12.6} />
          </div>
        </div>
        <Image alt="logo-3d" height={40} src={Logo3D} width={40} />
      </div>
    </Tooltip>
  );
}
