import { Button, Card, Input } from '@heroui/react';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { RobloxUser } from '@web/src/lib/api/roblox';
import { motion } from 'framer-motion';
import { ArrowDownCircle, ArrowUpCircle, User, Wallet } from 'lucide-react';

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

interface BalanceManagementProps {
  selectedUser: RobloxUser | null;
  balanceAmount: string;
  setBalanceAmount: (amount: string) => void;
  isLoading: {
    addBalance: boolean;
  };
  onAdjustBalance: (amount: number) => void;
}

export default function BalanceManagement({
  selectedUser,
  balanceAmount,
  setBalanceAmount,
  isLoading,
  onAdjustBalance,
}: BalanceManagementProps) {
  // Custom input styles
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
  const isUserSelected = !!selectedUser;

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-gradient-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25">
        <div className="p-6">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-gradient-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                <Wallet className="text-[#EA384D] text-xl" />
              </div>
              <div>
                <h3 className="text-white text-lg font-bold">Balance Management</h3>
                <p className="text-sm text-gray-400">Add or subtract funds from user accounts</p>
              </div>
            </div>
          </div>

          {isUserSelected ? (
            <div className="space-y-6 h-full">
              {/* Amount Input */}
              <div>
                <Input
                  classNames={inputStyles}
                  color="default"
                  description="Enter the amount to add or subtract"
                  label="Amount"
                  labelPlacement="outside"
                  min="0"
                  placeholder="0.00"
                  startContent={<CoinIcon />}
                  step="0.01"
                  type="number"
                  value={balanceAmount}
                  onChange={(e) => setBalanceAmount(e.target.value)}
                />
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-4 h-full">
                <Button
                  className="bg-gradient-to-r from-green-600 to-green-500 h-12 text-white font-medium border border-green-400/30 shadow-lg hover:shadow-green-600/30 transition-all"
                  isDisabled={!balanceAmount}
                  isLoading={isLoading.addBalance}
                  radius="md"
                  size="lg"
                  startContent={<ArrowUpCircle size={20} />}
                  onPress={() => onAdjustBalance(parseFloat(balanceAmount))}
                >
                  Add
                </Button>
                <Button
                  className="bg-gradient-to-r from-red-600 to-red-500 h-12 text-white font-medium border border-red-400/30 shadow-lg hover:shadow-red-600/30 transition-all"
                  isDisabled={!balanceAmount}
                  isLoading={isLoading.addBalance}
                  radius="md"
                  size="lg"
                  startContent={<ArrowDownCircle size={20} />}
                  onPress={() => onAdjustBalance(-1 * parseFloat(balanceAmount))}
                >
                  Subtract
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 flex flex-col items-center justify-center">
              <div className="p-4 bg-gradient-to-r from-[#EA384D]/10 to-[#D31027]/10 rounded-full mb-4">
                <User className="text-[#EA384D]" size={32} />
              </div>
              <h4 className="text-white font-medium mb-2">No User Selected</h4>
              <p className="text-gray-400 text-sm mb-6 max-w-sm">
                Please select a user from the search tab to manage their balance
              </p>
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
}
