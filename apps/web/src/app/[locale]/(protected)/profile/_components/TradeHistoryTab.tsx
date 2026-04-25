"use client";

import { Spinner } from "@heroui/react";
import { ChartBarIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { TradesTable } from "@web/src/app/[locale]/(protected)/admin/_components/content/trades/UserTrades/TradesTable";
import { trades } from "@web/src/lib/api/trades";
import { motion } from "motion/react";

export default function TradeHistoryTab() {
  const {
    data: userTrades,
    isPending,
    isFetching,
    isFetched,
  } = useQuery({
    queryKey: ["profile", "tradeHistory"],
    queryFn: trades.getPastTrades,
    enabled: true,
    retry: false,
    staleTime: 0,
  });

  if (isPending || isFetching) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (isFetched && (!userTrades || userTrades.length === 0)) {
    return (
      <motion.div
        animate={{ opacity: 1 }}
        className="p-8 bg-surface-secondary/40 border-t border-white/5 rounded-xl text-center backdrop-blur-sm will-change-[opacity]"
        initial={{ opacity: 0 }}
      >
        <ChartBarIcon className="mx-auto text-foreground/40 mb-3" size={32} />
        <p className="text-foreground/60">No trades found</p>
        <p className="text-xs text-foreground/40 mt-1">
          No trade history available
        </p>
      </motion.div>
    );
  }

  if (!userTrades?.length) return null;

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="will-change-transform"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3 }}
    >
      <TradesTable trades={userTrades} />
    </motion.div>
  );
}
