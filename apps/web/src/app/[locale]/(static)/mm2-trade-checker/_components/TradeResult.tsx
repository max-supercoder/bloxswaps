"use client";

import type Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo } from "react";

export type TradeResultType = "WIN" | "FAIR" | "LOSS" | "EMPTY";

export function getTradeResult(
  yourTotal: Decimal,
  theirTotal: Decimal,
): TradeResultType {
  if (yourTotal.isZero() || theirTotal.isZero()) return "EMPTY";
  const diff = theirTotal.minus(yourTotal);
  const pctDiff = diff.dividedBy(yourTotal).times(100);
  if (pctDiff.gt(5)) return "WIN";
  if (pctDiff.lt(-5)) return "LOSS";
  return "FAIR";
}

type TradeResultProps = {
  yourTotal: Decimal;
  theirTotal: Decimal;
  result: TradeResultType;
};

const resultStyles: Record<
  "WIN" | "FAIR" | "LOSS",
  { text: string; bg: string; border: string }
> = {
  WIN: {
    text: "text-green-400",
    bg: "bg-green-500/10",
    border: "border-green-500/30",
  },
  FAIR: {
    text: "text-yellow-400",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/30",
  },
  LOSS: {
    text: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/30",
  },
};

export default function TradeResult({
  yourTotal,
  theirTotal,
  result,
}: TradeResultProps) {
  const t = useTranslations("PAGES.TRADE_CHECKER");

  const barPosition = useMemo(() => {
    const total = yourTotal.plus(theirTotal);
    if (total.isZero()) return 50;
    return theirTotal.dividedBy(total).times(100).toNumber();
  }, [yourTotal, theirTotal]);

  if (result === "EMPTY") {
    return (
      <div className="text-center py-6">
        <p className="text-sm text-white/40">{t("RESULT.EMPTY")}</p>
      </div>
    );
  }

  const style = resultStyles[result];

  return (
    <div className="flex flex-col items-center gap-2 sm:gap-3 py-2 sm:py-4">
      {/* Progress bar */}
      <div className="w-full max-w-xs sm:max-w-md h-2.5 sm:h-3 rounded-full overflow-hidden bg-zinc-800/80 relative">
        {/* Gradient background */}
        <div className="absolute inset-0 flex">
          <div className="flex-1 bg-linear-to-r from-red-500/60 to-red-500/20" />
          <div className="w-px bg-white/20" />
          <div className="flex-1 bg-linear-to-r from-green-500/20 to-green-500/60" />
        </div>
        {/* Indicator */}
        <div
          className="absolute top-0 h-full w-1 bg-white rounded-full shadow-[0_0_6px_rgba(255,255,255,0.6)] transition-all duration-500 ease-out"
          style={{ left: `clamp(2%, ${barPosition}%, 98%)` }}
        />
      </div>

      {/* Result label */}
      <div
        className={`px-4 py-1.5 rounded-md border ${style.bg} ${style.border}`}
      >
        <span
          className={`text-sm font-bold tracking-wide uppercase ${style.text}`}
        >
          {result === "WIN" && t("RESULT.WIN")}
          {result === "FAIR" && t("RESULT.FAIR")}
          {result === "LOSS" && t("RESULT.LOSS")}
        </span>
      </div>
    </div>
  );
}
