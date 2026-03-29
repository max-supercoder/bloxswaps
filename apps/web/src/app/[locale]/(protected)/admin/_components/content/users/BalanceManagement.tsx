"use client";

import {
  Button,
  Card,
  Description,
  InputGroup,
  Label,
  TextField,
} from "@heroui/react";
import {
  ArrowCircleDownIcon,
  ArrowCircleUpIcon,
  WalletIcon,
} from "@phosphor-icons/react";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import {
  useAddBalance,
  useSubtractBalance,
} from "@web/src/hooks/admin/useAdminMutations";
import { useAdminStore } from "@web/src/stores/admin";
import { motion } from "motion/react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";

const INPUT_CLASSNAME =
  "w-full rounded-md border border-[#1A1A1D]/50 bg-[#060607] px-3 py-2.5 text-sm text-white placeholder:text-gray-500/70 shadow-lg shadow-black/10 outline-none transition-colors focus:border-accent/70";

export default function BalanceManagement() {
  const { balanceAmount, setBalanceAmount } = useAdminStore();
  const addBalance = useAddBalance();
  const subtractBalance = useSubtractBalance();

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
                <h3 className="text-white text-lg font-bold">
                  Balance Management
                </h3>
                <p className="text-sm text-gray-400">
                  Add or subtract funds from user accounts
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6 h-full">
            <div>
              <TextField className="space-y-1.5">
                <Label className="text-xs font-bold text-white">Amount</Label>
                <InputGroup
                  className={`${INPUT_CLASSNAME} p-0 focus-within:border-accent/70`}
                >
                  <InputGroup.Prefix className="pl-3 text-accent">
                    <CoinIcon />
                  </InputGroup.Prefix>
                  <InputGroup.Input
                    className="w-full bg-transparent py-2.5 pr-3 pl-2 text-sm text-white placeholder:text-gray-500/70 outline-none"
                    min="0"
                    placeholder="0.00"
                    step="0.01"
                    type="number"
                    value={balanceAmount}
                    onChange={(e) => setBalanceAmount(e.target.value)}
                  />
                </InputGroup>
                <Description className="text-xs text-gray-400">
                  Enter the amount to add or subtract
                </Description>
              </TextField>
            </div>

            <div className="grid grid-cols-2 gap-4 h-full">
              <Button
                className="bg-linear-to-r from-green-600 to-green-500 h-12 text-white font-medium border border-green-400/30 shadow-lg hover:shadow-green-600/30 transition-all"
                isDisabled={!balanceAmount}
                isPending={addBalance.isPending}
                size="lg"
                onPress={() => addBalance.mutate(parseFloat(balanceAmount))}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? null : <ArrowCircleUpIcon size={20} />}
                    {isPending ? "Adding..." : "Add"}
                  </>
                )}
              </Button>
              <Button
                className="bg-linear-to-r from-red-600 to-red-500 h-12 text-white font-medium border border-red-400/30 shadow-lg hover:shadow-red-600/30 transition-all"
                isDisabled={!balanceAmount}
                isPending={subtractBalance.isPending}
                size="lg"
                onPress={() =>
                  subtractBalance.mutate(parseFloat(balanceAmount))
                }
              >
                {({ isPending }) => (
                  <>
                    {isPending ? null : <ArrowCircleDownIcon size={20} />}
                    {isPending ? "Subtracting..." : "Subtract"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
