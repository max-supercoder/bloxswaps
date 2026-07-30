"use client";

import { Button, Spinner } from "@heroui/react";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import CoinIcon from "@web/src/components/ui/icons/CoinIcon";
import { useUserBalanceQuery } from "@web/src/hooks/admin/useUserBalanceQuery";
import { isNotFound } from "@web/src/lib/api/instance";
import { useAdminStore } from "@web/src/stores/admin";
import { AnimatePresence, motion } from "motion/react";
import { ADMIN_ANIMATION_VARIANTS } from "../../constants";

interface UserSelectionBarProps {
  onOpenSearch: () => void;
}

export default function UserSelectionBar({
  onOpenSearch,
}: UserSelectionBarProps) {
  const { selectedUser, clearSelectedUser } = useAdminStore();

  const {
    data: balanceData,
    isPending: isLoadingBalance,
    error: balanceError,
  } = useUserBalanceQuery();

  const balance = Number(balanceData?.siteBalance || 0);

  return (
    <AnimatePresence>
      {selectedUser && (
        <motion.div
          animate="show"
          className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 p-4 bg-linear-to-r from-[#0A0A0B] to-[#1A1A1D]/20 backdrop-blur-sm border border-border/50 rounded-lg mb-6"
          exit="hidden"
          initial="hidden"
          variants={ADMIN_ANIMATION_VARIANTS.listItem}
        >
          <div className="flex flex-wrap items-center gap-4 min-w-0">
            <RobloxAvatar
              alt={selectedUser.username}
              className="h-12 w-12 shrink-0 rounded-md"
              src={selectedUser.avatarUrl}
            />
            <div className="flex flex-col min-w-0">
              <span className="text-white font-semibold truncate">
                {selectedUser.displayName}
              </span>
              <span className="text-sm text-gray-400 truncate">
                @{selectedUser.username}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-400">Balance:</span>
              {isLoadingBalance && <Spinner color="current" size="sm" />}
              {/* Admin search covers all of Roblox, so a 404 here is routine — don't render a
                  confident 0. Any other failure is a real error and must not be reported as
                  "no account", which would be a claim about the user rather than the request. */}
              {balanceError && (
                <span className="text-sm text-gray-400">
                  {isNotFound(balanceError)
                    ? "No BloxSwaps account"
                    : "Couldn't load balance"}
                </span>
              )}
              {!isLoadingBalance && !balanceError && (
                <AnimatedNumber
                  className="gap-1"
                  prefix={<CoinIcon />}
                  value={balance}
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              className="bg-linear-to-r from-accent/10 to-[#D31027]/10 border border-accent/30 text-white hover:border-accent/50"
              size="sm"
              onPress={onOpenSearch}
            >
              <MagnifyingGlassIcon size={16} />
              Change User
            </Button>
            <Button
              isIconOnly
              className="border border-border/50 text-gray-400 hover:text-white hover:border-border"
              size="sm"
              onPress={clearSelectedUser}
            >
              <XIcon size={16} />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
