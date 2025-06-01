import { User as UserType } from '@bloxswaps/database';
import { Button, Card, Divider, Input } from '@heroui/react';
import { TradeWithItemDetails } from '@web/src/app/[locale]/admin/client';
import { motion } from 'framer-motion';
import { ArrowDownCircle, ArrowUpCircle, BarChart2, User } from 'lucide-react';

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

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring',
      duration: 0.5,
    },
  },
};

interface UserTradesProps {
  userId: string;
  setUserId: (id: string) => void;
  trades: TradeWithItemDetails[];
  foundUser: UserType | null;
  isLoading: boolean;
  onFetchTrades: () => void;
}

// Custom input styles for consistency
const inputStyles = {
  base: 'w-full',
  label: 'text-white text-xs font-bold mb-1.5',
  inputWrapper: [
    'bg-[#060607]',
    'border-[#1A1A1D]/50 border-1',
    'data-[hover=true]:border-[#1A1A1D]/80',
    'group-data-[focus=true]:border-accent/70',
    'h-10',
    'rounded-md',
    'shadow-lg',
    'shadow-black/10',
  ],
  input: ['text-white', 'placeholder:text-gray-500/70', 'text-xs', 'border-none'],
  description: 'text-xs text-gray-400 mt-1.5',
  errorMessage: 'text-tiny text-danger mt-1',
};

export default function UserTrades({
  userId,
  setUserId,
  trades,
  foundUser,
  isLoading,
  onFetchTrades,
}: UserTradesProps) {
  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  // Get status color based on trade status
  const getStatusColors = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return { bg: 'bg-green-900/30', border: 'border-green-500/30', text: 'text-green-400' };
      case 'CANCELLED':
        return { bg: 'bg-red-900/30', border: 'border-red-500/30', text: 'text-red-400' };
      default:
        return { bg: 'bg-yellow-900/30', border: 'border-yellow-500/30', text: 'text-yellow-300' };
    }
  };

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">Trade History</h3>
          <p className="text-xs text-gray-400">View trade history for a specific user</p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <Input
            className="flex-grow w-full sm:w-auto"
            classNames={inputStyles}
            color="default"
            label="User ID"
            labelPlacement="outside"
            placeholder="Enter User ID"
            startContent={
              <BarChart2 className="text-gray-500 pointer-events-none flex-shrink-0" size={14} />
            }
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onFetchTrades()}
          />
          <Button
            className="w-full sm:w-auto self-end bg-gradient-to-r from-[#EA384D] to-[#D31027] rounded-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10"
            isLoading={isLoading}
            radius="sm"
            variant="shadow"
            onPress={onFetchTrades}
          >
            Fetch Trades
          </Button>
        </div>

        {foundUser && (
          <div className="mt-4 bg-[#0F0F11] rounded-md border border-[#1A1A1D]/50 p-3 flex items-center">
            <User className="text-accent mr-2" size={16} />
            <span className="text-gray-400 text-sm">
              Viewing trades for:{' '}
              <span className="font-medium text-white">{foundUser.robloxUsername}</span>
            </span>
          </div>
        )}

        <Divider className="my-5 bg-[#1A1A1D]/50" />

        {trades.length > 0 ? (
          <div className="space-y-4">
            {trades.map((trade) => {
              const statusColors = getStatusColors(trade.status);
              return (
                <motion.div
                  key={trade.id}
                  className="bg-[#0F0F11] rounded-md p-4 shadow-md border border-[#1A1A1D]/30"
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
                        <ArrowUpCircle className="mr-1.5" size={14} />{' '}
                        {/* TODO: Add translation key COMMON.GIVEN_ITEMS */}Given Items
                      </div>
                      <ul className="space-y-2">
                        {trade.items
                          .filter((item) => item.tradeRole === 'GIVE')
                          .map((item) => (
                            <li key={item.id} className="flex justify-between text-xs">
                              <span className="text-white">{item.itemDetails.displayName}</span>
                              <span className="text-gray-400 font-medium">×{item.quantity}</span>
                            </li>
                          ))}
                      </ul>
                      {trade.items.filter((item) => item.tradeRole === 'GIVE').length === 0 && (
                        <span className="text-xs text-gray-500 italic">No items given</span>
                      )}
                    </div>
                    <div className="bg-[#060607] rounded-md p-3">
                      <div className="text-xs text-red-400 mb-2 font-medium flex items-center">
                        <ArrowDownCircle className="mr-1.5" size={14} /> Received Items
                      </div>
                      <ul className="space-y-2">
                        {trade.items
                          .filter((item) => item.tradeRole === 'RECEIVE')
                          .map((item) => (
                            <li key={item.id} className="flex justify-between text-xs">
                              <span className="text-white">{item.itemDetails.displayName}</span>
                              <span className="text-gray-400 font-medium">×{item.quantity}</span>
                            </li>
                          ))}
                      </ul>
                      {trade.items.filter((item) => item.tradeRole === 'RECEIVE').length === 0 && (
                        <span className="text-xs text-gray-500 italic">No items received</span>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-14 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <BarChart2 className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-1">No trades found</p>
            <p className="text-xs text-gray-500 mb-4">
              Enter a user ID and fetch their trade history
            </p>
            {userId && (
              <Button className="bg-[#0F0F11] text-white" size="sm" onPress={onFetchTrades}>
                Try Again
              </Button>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
}
