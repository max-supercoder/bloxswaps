"use client";

import { Spinner } from "@heroui/react";
import { WarningIcon } from "@phosphor-icons/react";
import { BotTradeDetails } from "@web/src/components/trades/BotTradeDetails";
import { useTradeDetailsQuery } from "@web/src/hooks/admin/useTradeDetailsQuery";

interface TransactionTradeDetailsProps {
  tradeId: string;
  botTradeId?: number | null;
}

export function TransactionTradeDetails({
  tradeId,
  botTradeId,
}: TransactionTradeDetailsProps) {
  const {
    data: trade,
    isLoading,
    isError,
    error,
  } = useTradeDetailsQuery(tradeId);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-8 bg-background">
        <Spinner color="danger" size="sm" />
        <span className="ml-2 text-gray-400 text-xs">
          Loading trade details...
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 bg-background text-red-400">
        <WarningIcon size={16} />
        <span className="text-xs">
          Failed to load trade details: {error?.message || "Unknown error"}
        </span>
      </div>
    );
  }

  if (!trade) {
    return (
      <div className="flex items-center justify-center py-8 bg-background text-gray-500">
        <span className="text-xs">Trade not found</span>
      </div>
    );
  }

  const botTrades = trade.botTrades ?? [];
  return (
    <BotTradeDetails botTrades={botTrades} highlightBotTradeId={botTradeId} />
  );
}
