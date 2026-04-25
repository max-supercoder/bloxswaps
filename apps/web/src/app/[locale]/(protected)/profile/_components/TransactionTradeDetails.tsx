"use client";

import { Spinner } from "@heroui/react";
import { WarningIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { trades } from "@web/src/lib/api/trades";
import { useTranslations } from "next-intl";
import { BotTradeDetails } from "../../admin/_components/content/trades/UserTrades/BotTradeDetails";

interface TransactionTradeDetailsProps {
  tradeId: string;
  botTradeId?: number | null;
}

export default function TransactionTradeDetails({
  tradeId,
  botTradeId,
}: TransactionTradeDetailsProps) {
  const t = useTranslations("PROFILE");
  const {
    data: trade,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["trade", tradeId],
    queryFn: () => trades.getById(tradeId),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-6 bg-white/[0.02]">
        <Spinner color="danger" size="sm" />
        <span className="ml-2 text-foreground/60 text-xs">
          {t("TRANSACTION_DETAILS.LOADING")}
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center gap-2 py-6 bg-white/[0.02] text-danger">
        <WarningIcon size={16} />
        <span className="text-xs">
          {t("TRANSACTION_DETAILS.FAILED", {
            message:
              error instanceof Error
                ? error.message
                : t("TRANSACTION_DETAILS.UNKNOWN_ERROR"),
          })}
        </span>
      </div>
    );
  }

  if (!trade) {
    return (
      <div className="flex items-center justify-center py-6 bg-white/[0.02] text-foreground/40">
        <span className="text-xs">{t("TRANSACTION_DETAILS.NOT_FOUND")}</span>
      </div>
    );
  }

  const botTrades = trade.botTrades ?? [];
  return (
    <BotTradeDetails botTrades={botTrades} highlightBotTradeId={botTradeId} />
  );
}
