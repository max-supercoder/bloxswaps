"use client";

import Logo3D from "@web/public/images/tradeArrows.png";

import Image from "next/image";
import { useTranslations } from "next-intl";

export default function TradePageLoader() {
  const t = useTranslations("PAGES.TRADE.LOADER");

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#080b12] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-spin">
          <Image
            alt="BloxSwaps loading"
            className="h-14 w-14"
            height={56}
            priority
            src={Logo3D}
            width={56}
          />
        </div>
        <p className="text-sm font-semibold text-white/60 uppercase tracking-wider">
          {t("LOADING_TEXT")}
        </p>
      </div>
    </div>
  );
}
