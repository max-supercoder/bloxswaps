"use client";

import { Spinner } from "@heroui/react";
import { TransactionsTable } from "@web/src/components/transactions/TransactionsTable";
import { useUserTransactionsQuery } from "@web/src/hooks/user/useTransactionsQuery";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import TransactionTradeDetails from "./TransactionTradeDetails";

export default function TransactionsTab() {
  const t = useTranslations("PROFILE");
  const { data: transactions, isLoading } = useUserTransactionsQuery();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (!transactions?.length) {
    return (
      <motion.div
        animate={{ opacity: 1 }}
        className="p-8 bg-surface-secondary/40 border-t border-white/5 rounded-xl text-center backdrop-blur-sm will-change-[opacity]"
        initial={{ opacity: 0 }}
      >
        <p className="text-foreground/60">{t("TRANSACTIONS.EMPTY")}</p>
      </motion.div>
    );
  }

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="will-change-transform"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3 }}
    >
      <TransactionsTable
        renderTradeDetails={({ tradeId, botTradeId }) =>
          tradeId ? (
            <TransactionTradeDetails
              botTradeId={botTradeId}
              tradeId={tradeId}
            />
          ) : null
        }
        transactions={transactions}
      />
    </motion.div>
  );
}
