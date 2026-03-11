"use client";

import { Spinner } from "@heroui/react";
import { ChartBarIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { TradesTable } from "@web/src/app/[locale]/(protected)/admin/_components/content/trades/UserTrades/TradesTable";
import { trades } from "@web/src/lib/api/trades";
import { motion } from "framer-motion";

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
        className="p-8 bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-xl text-center will-change-[opacity]"
        initial={{ opacity: 0 }}
      >
        <ChartBarIcon className="mx-auto text-gray-500 mb-3" size={32} />
        <p className="text-gray-400">No trades found</p>
        <p className="text-xs text-gray-500 mt-1">No trade history available</p>
      </motion.div>
    );
  }

  if (!userTrades?.length) return null;

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4 will-change-transform"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3 }}
    >
      <TradesTable trades={userTrades} />
    </motion.div>
  );
}
