"use client";

import { Button, Separator, Spinner } from "@heroui/react";
import {
  ArrowClockwiseIcon,
  CurrencyCircleDollarIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { TransactionsTable } from "@web/src/components/transactions/TransactionsTable";
import { useUserTransactionsQuery } from "@web/src/hooks/admin/useUserTransactionsQuery";
import { useAdminStore } from "@web/src/stores/admin";
import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { TransactionTradeDetails } from "./TransactionTradeDetails";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export default function UserTransactions() {
  const { selectedUser } = useAdminStore();
  const searchParams = useSearchParams();
  const initialTradeIdSearch = searchParams.get("tradeId") ?? "";
  const tTx = useTranslations("PROFILE.TRANSACTIONS");
  const {
    data: transactions,
    isFetching,
    isFetched,
    refetch,
  } = useUserTransactionsQuery();

  const handleFetchTransactions = () => {
    refetch();
  };

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={containerVariants}
    >
      <div className="mb-4">
        <h3 className="text-white text-sm font-bold mb-1">
          Transaction History
        </h3>
        <p className="text-xs text-gray-400">
          View balance transaction history for{" "}
          {selectedUser?.username || "selected user"}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <Button
          className="bg-linear-to-r from-accent to-[#D31027] rounded-md justify-center items-center flex border-roblox border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10"
          isPending={isFetching}
          variant="primary"
          onPress={handleFetchTransactions}
        >
          {isFetching ? "Fetching..." : "Fetch Transactions"}
        </Button>
        {transactions && transactions.length > 0 && (
          <span className="text-xs text-gray-400">
            {tTx("FOUND_COUNT", { count: transactions.length })}
          </span>
        )}
      </div>

      <Separator className="bg-surface/50" />

      {isFetching ? (
        <div className="flex justify-center items-center py-12">
          <Spinner color="danger" size="lg" />
        </div>
      ) : transactions && transactions.length > 0 ? (
        <TransactionsTable
          initialTradeIdSearch={initialTradeIdSearch}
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
      ) : isFetched ? (
        <div className="text-center py-14 px-6 bg-background rounded-md border border-border/30">
          <CurrencyCircleDollarIcon
            className="mx-auto text-gray-500 mb-3"
            size={32}
          />
          <p className="text-gray-400 mb-1">No transactions found</p>
          <p className="text-xs text-gray-500">
            This user has no balance transaction history
          </p>
        </div>
      ) : (
        <div className="text-center py-14 px-6 bg-background rounded-md border border-dashed border-border/30">
          <ArrowClockwiseIcon
            className="mx-auto text-accent/70 mb-3"
            size={32}
          />
          <p className="text-gray-300 mb-1">Ready to fetch</p>
          <p className="text-xs text-gray-500 inline-flex items-center gap-1">
            <MagnifyingGlassIcon size={12} />
            Click &quot;Fetch Transactions&quot; to load history
          </p>
        </div>
      )}
    </motion.div>
  );
}
