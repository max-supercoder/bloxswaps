"use client";

import { Button, Card, Separator, Spinner } from "@heroui/react";
import { ChartBarIcon } from "@phosphor-icons/react";
import { TradesTable } from "@web/src/components/trades/TradesTable";
import { useUserTradesQuery } from "@web/src/hooks/admin/useUserTradesQuery";
import { useAdminStore } from "@web/src/stores/admin";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export default function UserTrades() {
  const { selectedUser } = useAdminStore();
  const [hasFetched, setHasFetched] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: trigger-only — reset when the admin picks a different user
  useEffect(() => {
    setHasFetched(false);
  }, [selectedUser?.robloxUserId]);

  const { data, isFetching, isFetched } = useUserTradesQuery({
    enabled: hasFetched,
  });

  const handleFetchTrades = () => {
    setHasFetched(true);
  };

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={containerVariants}
    >
      <Card className="bg-overlay p-5 border border-border/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">Trade History</h3>
          <p className="text-xs text-gray-400">
            View trade history for {selectedUser?.username || "selected user"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            className="bg-linear-to-r from-accent to-[#D31027] rounded-md justify-center items-center flex border-roblox border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10"
            isPending={isFetching}
            variant="primary"
            onPress={handleFetchTrades}
          >
            {isFetching ? "Fetching..." : "Fetch Trades"}
          </Button>
          {data && data.length > 0 && (
            <span className="text-xs text-gray-400">
              {data.length} trade(s) found
            </span>
          )}
        </div>

        <Separator className="my-5 bg-surface/50" />

        {isFetching && !data ? (
          <div className="flex justify-center items-center py-12">
            <Spinner color="danger" size="lg" />
          </div>
        ) : data && data.length > 0 ? (
          <TradesTable trades={data} />
        ) : isFetched ? (
          <div className="text-center py-14 px-6 bg-background rounded-md border border-border/30">
            <ChartBarIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">No trades found</p>
            <p className="text-xs text-gray-500">
              This user has no trade history
            </p>
          </div>
        ) : (
          <div className="text-center py-14 px-6 bg-background rounded-md border border-border/30">
            <ChartBarIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">
              Click &quot;Fetch Trades&quot; to load trade history
            </p>
            <p className="text-xs text-gray-500">Trade data will appear here</p>
          </div>
        )}
      </Card>
    </motion.div>
  );
}
