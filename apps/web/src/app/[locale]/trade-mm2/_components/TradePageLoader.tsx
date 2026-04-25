"use client";

import Logo3D from "@web/public/images/tradeArrows.png";
import { motion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";

export default function TradePageLoader() {
  const t = useTranslations("PAGES.TRADE.LOADER");

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="relative h-dvh w-full overflow-hidden bg-background flex items-center justify-center"
      exit={{ opacity: 0 }}
      initial={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >
      <motion.div
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-4"
        initial={{ opacity: 0, y: 8 }}
        transition={{ delay: 0.05, duration: 0.2, ease: "easeOut" }}
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{
            duration: 2.6,
            ease: "linear",
            repeat: Number.POSITIVE_INFINITY,
          }}
        >
          <Image
            alt="BloxSwaps loading"
            className="h-14 w-14"
            height={56}
            priority
            src={Logo3D}
            width={56}
          />
        </motion.div>
        <p className="text-sm font-semibold text-white/60 uppercase tracking-wider">
          {t("LOADING_TEXT")}
        </p>
      </motion.div>
    </motion.div>
  );
}
