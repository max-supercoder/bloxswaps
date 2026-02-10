"use client";

import { Card, Divider, Spinner } from "@heroui/react";
import { ChartBarIcon } from "@phosphor-icons/react";
import { TradesTable } from "@web/src/app/[locale]/(protected)/admin/_components/content/trades/UserTrades/TradesTable";
import { useQuery } from "@tanstack/react-query";
import { trades } from "@web/src/lib/api/trades";
import { useAuthStore } from "@web/src/stores/auth";
import { motion } from "framer-motion";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export default function TradeHistoryTab() {
  const { user } = useAuthStore();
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

  const profileUsername = user?.robloxUsername || "selected user";

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">Trade History</h3>
          <p className="text-xs text-gray-400">View trade history for {profileUsername}</p>
        </div>

        {userTrades && userTrades.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">{userTrades.length} trade(s) found</span>
          </div>
        )}

        <Divider className="my-5 bg-[#1A1A1D]/50" />

        {isPending || isFetching ? (
          <div className="flex justify-center items-center py-12">
            <Spinner color="danger" size="lg" />
          </div>
        ) : userTrades && userTrades.length > 0 ? (
          <TradesTable trades={userTrades} />
        ) : isFetched ? (
          <div className="text-center py-14 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <ChartBarIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">No trades found</p>
            <p className="text-xs text-gray-500">This user has no trade history</p>
          </div>
        ) : null}
      </Card>
    </motion.div>
  );
}
