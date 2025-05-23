import { User as UserType } from '@bloxswaps/database';
import { Button, Card, Input } from '@heroui/react';
import CoinIcon from '@web/src/components/ui/icons/CoinIcon';
import { motion } from 'framer-motion';
import { ArrowDownCircle, ArrowUpCircle, User } from 'lucide-react';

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
  userId: string;
  setUserId: (id: string) => void;
  foundUser: UserType | null;
  balanceAmount: string;
  setBalanceAmount: (amount: string) => void;
  isLoading: {
    addBalance: boolean;
    subtractBalance: boolean;
  };
  onAddBalance: () => void;
  onSubtractBalance: () => void;
  onViewUserDetails: () => void;
  onFindUser: () => void;
}

export default function BalanceManagement({
  userId,
  setUserId,
  foundUser,
  balanceAmount,
  setBalanceAmount,
  isLoading,
  onAddBalance,
  onSubtractBalance,
  onViewUserDetails,
  onFindUser,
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

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-4">
          <h3 className="text-white text-sm font-bold mb-1">Manage User Balance</h3>
          <p className="text-xs text-gray-400">Add or subtract funds from user accounts</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30">
            <div className="mb-5">
              <Input
                classNames={inputStyles}
                color="default"
                description="Enter the user's unique identifier"
                label="User ID"
                labelPlacement="outside"
                placeholder="User ID"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </div>

            <div className="mb-5">
              <Input
                classNames={inputStyles}
                color="default"
                description="Enter the amount to add or subtract"
                label="Amount"
                labelPlacement="outside"
                min="0"
                placeholder="0.00"
                startContent={<CoinIcon height={14} width={14} />}
                step="0.01"
                type="number"
                value={balanceAmount}
                onChange={(e) => setBalanceAmount(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8">
              <Button
                className="bg-gradient-to-r from-green-600 to-green-500 rounded-md justify-center items-center flex border-green-400 border-1 shadow-lg hover:shadow-green-600/50 transition-all"
                isLoading={isLoading.addBalance}
                radius="sm"
                startContent={<ArrowUpCircle size={16} />}
                variant="shadow"
                onPress={onAddBalance}
              >
                Add Balance
              </Button>
              <Button
                className="bg-gradient-to-r from-red-600 to-red-700 rounded-md justify-center items-center flex border-red-400 border-1 shadow-lg hover:shadow-red-600/50 transition-all"
                isLoading={isLoading.subtractBalance}
                radius="sm"
                startContent={<ArrowDownCircle size={16} />}
                variant="shadow"
                onPress={onSubtractBalance}
              >
                Subtract
              </Button>
            </div>
          </div>

          <div className="bg-[#0F0F11] rounded-md p-5 border border-[#1A1A1D]/30">
            <h3 className="text-white text-sm font-medium mb-4 pb-2 border-b border-[#1A1A1D]/30">
              User Information
            </h3>

            {foundUser ? (
              <div className="space-y-4">
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-accent/20 rounded-full flex items-center justify-center mr-3">
                    <User className="text-accent" size={16} />
                  </div>
                  <div>
                    <p className="text-white font-medium">{foundUser.robloxUsername}</p>
                    <p className="text-xs text-gray-400 break-all">{foundUser.id}</p>
                  </div>
                </div>

                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">Current Balance</div>
                  <div className="text-xl text-accent font-semibold">
                    {typeof foundUser.siteBalance === 'object' && 'toFixed' in foundUser.siteBalance
                      ? foundUser.siteBalance.toFixed(2)
                      : foundUser.siteBalance}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    className="bg-[#060607] text-white text-xs px-3"
                    size="sm"
                    onPress={onViewUserDetails}
                  >
                    View Full Details
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 flex flex-col items-center justify-center">
                <User className="text-gray-500 mb-3" size={28} />
                <p className="text-gray-400">No user selected</p>
                <p className="text-xs text-gray-500 mt-1 mb-4">
                  Enter a user ID or find a user first
                </p>
                <Button className="bg-[#060607] text-white text-xs" size="sm" onPress={onFindUser}>
                  Find User
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
