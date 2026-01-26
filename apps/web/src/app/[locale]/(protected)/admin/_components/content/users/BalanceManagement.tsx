import { Button, Card, Input } from "@heroui/react";
import {
  ArrowCircleDownIcon,
  ArrowCircleUpIcon,
  UserIcon,
  WalletIcon,
} from "@phosphor-icons/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { motion } from "framer-motion";
import { ADMIN_ANIMATION_VARIANTS, ADMIN_INPUT_CLASSNAMES } from "../../constants";

interface BalanceManagementProps {
  selectedUser: AdminSearchResultRobloxUser | null;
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
  const inputStyles = {
    ...ADMIN_INPUT_CLASSNAMES,
    inputWrapper: [...ADMIN_INPUT_CLASSNAMES.inputWrapper, "h-10"],
    input: [...ADMIN_INPUT_CLASSNAMES.input, "text-xs"],
  };
  const isUserSelected = !!selectedUser;

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={ADMIN_ANIMATION_VARIANTS.container}
    >
      <Card className="bg-linear-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25">
        <div className="p-6">
          <div className="mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                <WalletIcon className="text-[#EA384D] text-xl" size={24} />
              </div>
              <div>
                <h3 className="text-white text-lg font-bold">Balance Management</h3>
                <p className="text-sm text-gray-400">Add or subtract funds from user accounts</p>
              </div>
            </div>
          </div>

          {isUserSelected ? (
            <div className="space-y-6 h-full">
              <div>
                <Input
                  classNames={inputStyles}
                  color="default"
                  description="Enter the amount to add or subtract"
                  min="0"
                  placeholder="0.00"
                  startContent={<CoinIcon />}
                  step="0.01"
                  type="number"
                  value={balanceAmount}
                  onChange={(e) => setBalanceAmount(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 h-full">
                <Button
                  className="bg-linear-to-r from-green-600 to-green-500 h-12 text-white font-medium border border-green-400/30 shadow-lg hover:shadow-green-600/30 transition-all"
                  isDisabled={!balanceAmount}
                  isLoading={isLoading.addBalance}
                  radius="md"
                  size="lg"
                  startContent={<ArrowCircleUpIcon size={20} />}
                  onPress={() => onAdjustBalance(parseFloat(balanceAmount))}
                >
                  Add
                </Button>
                <Button
                  className="bg-linear-to-r from-red-600 to-red-500 h-12 text-white font-medium border border-red-400/30 shadow-lg hover:shadow-red-600/30 transition-all"
                  isDisabled={!balanceAmount}
                  isLoading={isLoading.addBalance}
                  radius="md"
                  size="lg"
                  startContent={<ArrowCircleDownIcon size={20} />}
                  onPress={() => onAdjustBalance(-1 * parseFloat(balanceAmount))}
                >
                  Subtract
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 flex flex-col items-center justify-center">
              <div className="p-4 bg-linear-to-r from-[#EA384D]/10 to-[#D31027]/10 rounded-full mb-4">
                <UserIcon className="text-[#EA384D]" size={32} />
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
