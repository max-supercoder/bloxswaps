"use client";

import Logo3D from "@web/public/images/tradeArrows.png";
import { motion } from "framer-motion";
import Image from "next/image";

export default function TradePageLoader() {
  return (
    <motion.div
      animate={{ opacity: 1, scale: 1 }}
      className="relative h-[calc(100dvh-4rem)] w-full overflow-hidden bg-[#06080DCC] bg-cover"
      exit={{ opacity: 0, scale: 0.5 }}
      initial={{ opacity: 0, scale: 1.01 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
    >
      <motion.div
        animate={{ opacity: 0.5, scale: 1 }}
        className="absolute inset-0  bg-[radial-gradient(circle_at_center,rgba(234,56,77,0.18),transparent_62%)]"
        exit={{ opacity: 0, scale: 1.02 }}
        initial={{ opacity: 0, scale: 0.78 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      />
      <div className="relative z-10 flex h-full items-center justify-center px-4">
        <motion.div
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="flex flex-col items-center gap-4 rounded-2xl px-8 py-7"
          exit={{ opacity: 0, y: -12, scale: 0.98 }}
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          transition={{ delay: 0.08, duration: 0.24, ease: "easeOut" }}
        >
          <div className="relative">
            <motion.div
              animate={{ opacity: [0.2, 0.6, 0.2], scale: [0.92, 1.08, 0.92] }}
              className="absolute inset-0 rounded-full bg-accent/25 blur-xl"
              transition={{ duration: 1.4, ease: "easeInOut", repeat: Number.POSITIVE_INFINITY }}
            />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2.6, ease: "linear", repeat: Number.POSITIVE_INFINITY }}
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
          </div>
          <p className="text-lg font-bold text-white uppercase">Loading all the godlies</p>
        </motion.div>
      </div>
    </motion.div>
  );
}
