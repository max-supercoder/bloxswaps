"use client";

import { Spinner } from "@heroui/react";
import { ChartBarIcon } from "@phosphor-icons/react";
import { TradesTable } from "@web/src/components/trades/TradesTable";
import { usePastTradesQuery } from "@web/src/hooks/user/useTradesQuery";
import { motion } from "motion/react";
import { useState } from "react";

export default function TradeHistoryTab() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const { data, isPending } = usePastTradesQuery({ page, pageSize });

  if (isPending) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner color="danger" size="lg" />
      </div>
    );
  }

  if (!data || data.meta.total === 0) {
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

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="will-change-transform"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3 }}
    >
      <TradesTable
        page={page}
        pageSize={pageSize}
        total={data.meta.total}
        totalPages={data.meta.totalPages}
        trades={data.items}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />
    </motion.div>
  );
}
