import type { Prisma } from "@bloxswaps/database";
import { Button } from "@heroui/react";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { motion } from "framer-motion";

type TradeWithItemDetails = Prisma.TradeGetPayload<{
  include: {
    botTrades: {
      include: {
        items: {
          include: { itemDetails: true };
        };
      };
    };
  };
}>;

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

// const itemVariants = {
//   hidden: { opacity: 0, y: 20 },
//   show: {
//     opacity: 1,
//     y: 0,
//     transition: {
//       type: "spring",
//       duration: 0.5,
//     },
//   },
// };

interface RecentTradesProps {
  trades: TradeWithItemDetails[];
  isLoading: boolean;
  onRefresh: () => void;
}

export default function RecentTrades({
  isLoading,
  onRefresh,
}: RecentTradesProps) {
  // Format date for display
  // const formatDate = (dateString: string) => {
  //   const date = new Date(dateString);
  //   return date.toLocaleString();
  // };

  // // Get status color based on trade status
  // const getStatusColors = (status: string) => {
  //   switch (status) {
  //     case "COMPLETED":
  //       return { bg: "bg-green-900/30", border: "border-green-500/30", text: "text-green-400" };
  //     case "CANCELLED":
  //       return { bg: "bg-red-900/30", border: "border-red-500/30", text: "text-red-400" };
  //     default:
  //       return { bg: "bg-yellow-900/30", border: "border-yellow-500/30", text: "text-yellow-300" };
  //   }
  // };

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={containerVariants}
    >
      <div className="flex justify-between items-center mb-4 flex-col sm:flex-row gap-4 sm:gap-0">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Recent Site Trades
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Displaying the most recent trades across the platform
          </p>
        </div>
        <Button
          className="bg-linear-to-r from-[#EA384D] to-[#D31027] w-full sm:w-auto"
          endContent={!isLoading && <ArrowsClockwiseIcon size={16} />}
          isLoading={isLoading}
          radius="sm"
          size="sm"
          spinner={<ArrowsClockwiseIcon className="animate-spin" size={16} />}
          variant="shadow"
          onPress={onRefresh}
        >
          Refresh
        </Button>
      </div>

      {/* {trades.length > 0 ? (
        <div className="space-y-4">
          {trades.map((trade) => {
            const statusColors = getStatusColors(trade.status);
            const botTrades = trade.botTrades || [];
            return (
              <motion.div
                key={trade.id}
                className="bg-[#0A0A0B] rounded-md p-4 shadow-md border border-[#1A1A1D]/30"
                variants={itemVariants}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-3">
                  <div className="flex flex-col">
                    <div className="flex items-center flex-wrap">
                      <span className="text-white font-medium tracking-wide break-all">
                        {trade.id}
                      </span>
                      <div className="ml-3 h-1.5 w-1.5 rounded-full bg-[#1A1A1D]" />
                      <span className="text-sm text-gray-400 ml-3">
                        {formatDate(trade.createdAt.toISOString())}
                      </span>
                    </div>
                    <span className="text-sm text-accent/80 mt-1">User: {trade.userId}</span>
                  </div>
                  <div
                    className={`px-3 py-1 rounded-full mt-2 md:mt-0 ${statusColors.bg} ${statusColors.border} border ${statusColors.text} text-xs font-medium`}
                  >
                    {trade.status}
                  </div>
                </div>
                <Divider className="my-3 bg-[#1A1A1D]/30" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                  <div className="bg-[#060607] rounded-md p-3">
                    <div className="text-xs text-green-400 mb-2 font-medium flex items-center">
                      <ArrowCircleUpIcon className="mr-1.5" size={14} /> Given Items
                    </div>
                    <ul className="space-y-2">
                      {botTrades
                        .filter((item) => item.tradeRole === "GIVE")
                        .map((item) => (
                          <li key={item.id} className="flex justify-between text-xs">
                            <span className="text-white">{item.displayName}</span>
                            <span className="text-gray-400 font-medium">×{item.quantity}</span>
                          </li>
                        ))}
                    </ul>
                    {trade.botTrades.filter((item) => item.tradeRole === "GIVE").length === 0 && (
                      <span className="text-xs text-gray-500 italic">No items given</span>
                    )}
                  </div>
                  <div className="bg-[#060607] rounded-md p-3">
                    <div className="text-xs text-red-400 mb-2 font-medium flex items-center">
                      <ArrowCircleDownIcon className="mr-1.5" size={14} /> Received Items
                    </div>
                    <ul className="space-y-2">
                      {trade.items
                        .filter((item) => item.tradeRole === "RECEIVE")
                        .map((item) => (
                          <li key={item.id} className="flex justify-between text-xs">
                            <span className="text-white">{item.itemDetails.displayName}</span>
                            <span className="text-gray-400 font-medium">×{item.quantity}</span>
                          </li>
                        ))}
                    </ul>
                    {trade.items.filter((item) => item.tradeRole === "RECEIVE").length === 0 && (
                      <span className="text-xs text-gray-500 italic">No items received</span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 px-6 bg-[#0A0A0B] rounded-lg border border-[#1A1A1D]/30">
          <ChartBarIcon className="mx-auto text-gray-500 mb-3" size={32} />
          <p className="text-gray-400 mb-2">No recent trades found</p>
          <p className="text-xs text-gray-500 mb-4">Click Refresh to load recent platform trades</p>
          <Button className="bg-[#0F0F11] text-white" size="sm" onPress={onRefresh}>
            Load Trades
          </Button>
        </div>
      )} */}
    </motion.div>
  );
}
