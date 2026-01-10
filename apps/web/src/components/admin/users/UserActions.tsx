"use client";

import { Button, Card, Textarea } from "@heroui/react";
import { ProhibitIcon, ShieldCheckIcon, UserIcon } from "@phosphor-icons/react";
import type { AdminSearchResultRobloxUser } from "@web/src/types/admin";
import { motion } from "framer-motion";
import { useState } from "react";

interface UserActionsProps {
  selectedUser: AdminSearchResultRobloxUser | null;
  isLoading: {
    banUser: boolean;
    unbanUser: boolean;
  };
  onBanUser: (username?: string, reason?: string) => void;
  onUnbanUser: (username?: string) => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 15 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 180,
      damping: 20,
    },
  },
};

export default function UserActions({
  selectedUser,
  isLoading,
  onBanUser,
  onUnbanUser,
}: UserActionsProps) {
  const [reason, setReason] = useState("");

  const inputStyles = {
    base: "w-full",
    label: "text-white text-xs font-bold mb-1.5",
    inputWrapper: [
      "bg-[#060607]",
      "border-[#1A1A1D]/50 border-1",
      "data-[hover=true]:border-[#1A1A1D]/80",
      "group-data-[focus=true]:border-accent/70",
      "min-h-[42px]",
      "rounded-md",
      "shadow-lg",
      "shadow-black/10",
    ],
    input: ["text-white", "placeholder:text-gray-500/70", "text-sm", "border-none"],
    description: "text-xs text-gray-400 mt-1.5",
  };

  const textareaStyles = {
    ...inputStyles,
    inputWrapper: [...inputStyles.inputWrapper, "min-h-[96px]"],
    input: [...inputStyles.input, "resize-none", "py-2"],
  };

  const handleBan = () => {
    onBanUser(selectedUser?.username, reason.trim() || undefined);
  };

  const handleUnban = () => {
    onUnbanUser(selectedUser?.username);
  };

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <motion.div variants={cardVariants}>
        <Card className="bg-linear-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25">
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                  <ShieldCheckIcon className="text-[#EA384D] text-xl" size={24} />
                </div>
                <div>
                  <h3 className="text-white text-lg font-bold">User Actions</h3>
                  <p className="text-sm text-gray-400">
                    Manage enforcement actions for the selected user
                  </p>
                </div>
              </div>
            </div>

            {selectedUser ? (
              <>
                <div className="grid gap-4 md:grid-cols-2">
                  <Textarea
                    classNames={textareaStyles}
                    label="Ban Reason"
                    placeholder="Provide an optional reason for the ban"
                    value={reason}
                    onValueChange={setReason}
                  />
                  <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-4 text-sm text-gray-300 space-y-2">
                    <div className="flex items-center gap-2 text-white font-semibold">
                      <ShieldCheckIcon className="text-[#EA384D]" size={16} />
                      <span>Moderation Notes</span>
                    </div>
                    <p className="text-xs text-gray-400">
                      Bans apply instantly and prevent the user from accessing trading features
                      until they are unbanned.
                    </p>
                    <p className="text-xs text-gray-500">
                      Reasons help the team keep track of enforcement history but are not required.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Button
                    className="bg-linear-to-r from-red-600 to-red-500 h-11 text-white font-medium border border-red-400/30 shadow-lg hover:shadow-red-600/30 transition-all"
                    isLoading={isLoading.banUser}
                    startContent={<ProhibitIcon size={18} />}
                    onPress={handleBan}
                  >
                    Ban User
                  </Button>
                  <Button
                    className="bg-linear-to-r from-emerald-600 to-emerald-500 h-11 text-white font-medium border border-emerald-400/30 shadow-lg hover:shadow-emerald-600/30 transition-all"
                    isLoading={isLoading.unbanUser}
                    startContent={<ShieldCheckIcon size={18} />}
                    variant="shadow"
                    onPress={handleUnban}
                  >
                    Unban User
                  </Button>
                </div>
              </>
            ) : (
              <Card className="bg-linear-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25 py-12 flex flex-col items-center">
                <div className="p-4 bg-linear-to-r from-[#EA384D]/10 to-[#D31027]/10 rounded-full mb-4">
                  <UserIcon className="text-[#EA384D]" size={32} />
                </div>
                <h4 className="text-white font-medium mb-2">No User Selected</h4>
                <p className="text-gray-400 text-sm max-w-sm text-center">
                  Select a user to manage moderation actions like bans and unbans.
                </p>
              </Card>
            )}
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
