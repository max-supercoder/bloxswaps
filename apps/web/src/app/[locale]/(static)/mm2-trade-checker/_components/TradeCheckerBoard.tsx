"use client";

import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { abbreviatePrice } from "@web/src/lib/utils";
import type Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import TradeSlot, { type TradeSlotItem } from "./TradeSlot";

type TradeCheckerBoardProps = {
  yourOffer: (TradeSlotItem | null)[];
  theirOffer: (TradeSlotItem | null)[];
  yourTotal: Decimal;
  theirTotal: Decimal;
  onSlotClick: (side: "your" | "their", index: number) => void;
};

function SidePanel({
  label,
  slots,
  total,
  side,
  onSlotClick,
}: {
  label: string;
  slots: (TradeSlotItem | null)[];
  total: Decimal;
  side: "your" | "their";
  onSlotClick: (side: "your" | "their", index: number) => void;
}) {
  const displayTotal = useMemo(
    () => (total.isZero() ? "0" : abbreviatePrice(total.toString())),
    [total],
  );

  return (
    <div className="flex-1 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-2 sm:mb-3">
        <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide">
          {label}
        </span>
        <div className="flex items-center gap-1">
          <CoinIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span className="text-xs sm:text-sm font-semibold text-gray-300">
            {displayTotal}
          </span>
        </div>
      </div>

      {/* 2x2 Grid — on very small screens use tighter gap */}
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-2 sm:gap-2">
        {slots.map((slot, index) => (
          <TradeSlot
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed set of slots written in place, so position is the identity
            key={`${side}-${index}`}
            slot={slot}
            onClick={() => onSlotClick(side, index)}
          />
        ))}
      </div>
    </div>
  );
}

export default function TradeCheckerBoard({
  yourOffer,
  theirOffer,
  yourTotal,
  theirTotal,
  onSlotClick,
}: TradeCheckerBoardProps) {
  const t = useTranslations("PAGES.TRADE_CHECKER");

  return (
    <div className="flex flex-col sm:flex-row gap-3 sm:gap-6">
      <SidePanel
        label={t("YOUR_OFFER")}
        side="your"
        slots={yourOffer}
        total={yourTotal}
        onSlotClick={onSlotClick}
      />

      {/* Divider */}
      <div className="hidden sm:flex items-center shrink-0">
        <div className="w-px h-full bg-white/10" />
      </div>
      <div className="sm:hidden w-full h-px bg-white/10" />

      <SidePanel
        label={t("THEIR_OFFER")}
        side="their"
        slots={theirOffer}
        total={theirTotal}
        onSlotClick={onSlotClick}
      />
    </div>
  );
}
