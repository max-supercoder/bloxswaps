"use client";

import { Spinner } from "@heroui/react";
import { ChartBarIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { TradesTable } from "@web/src/app/[locale]/(protected)/admin/_components/content/trades/UserTrades/TradesTable";
import { trades } from "@web/src/lib/api/trades";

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
      <div className="p-8 bg-[#0A0A0B] border border-[#1A1A1D]/50 rounded-xl text-center will-change-[opacity]">
        <ChartBarIcon className="mx-auto text-gray-500 mb-3" size={32} />
        <p className="text-gray-400">No trades found</p>
        <p className="text-xs text-gray-500 mt-1">No trade history available</p>
      </div>
    );
  }

  if (!userTrades?.length) return null;

  return (
    <div className="flex flex-col gap-4 will-change-transform">
      <TradesTable trades={userTrades} />
    </div>
  );
}
