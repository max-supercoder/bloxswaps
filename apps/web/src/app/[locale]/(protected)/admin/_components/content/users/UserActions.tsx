"use client";

import { Button, Card, InputGroup, Label, TextField } from "@heroui/react";
import { ProhibitIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import {
  useBanUser,
  useUnbanUser,
} from "@web/src/hooks/admin/useAdminMutations";
import { motion } from "motion/react";
import { useState } from "react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
} as const;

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
} as const;

export default function UserActions() {
  const banUser = useBanUser();
  const unbanUser = useUnbanUser();
  const [reason, setReason] = useState("");

  const handleBan = () => {
    banUser.mutate(reason.trim() || undefined);
  };

  const handleUnban = () => {
    unbanUser.mutate();
  };

  return (
    <motion.div
      animate="show"
      className="space-y-6"
      initial="hidden"
      variants={containerVariants}
    >
      <motion.div variants={cardVariants}>
        <Card className="bg-linear-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-[#1A1A1D]/50 shadow-2xl shadow-black/25">
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-linear-to-r from-[#EA384D]/20 to-[#D31027]/20 rounded-lg">
                  <ShieldCheckIcon
                    className="text-[#EA384D] text-xl"
                    size={24}
                  />
                </div>
                <div>
                  <h3 className="text-white text-lg font-bold">User Actions</h3>
                  <p className="text-sm text-gray-400">
                    Manage enforcement actions for the selected user
                  </p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <TextField className="space-y-1.5">
                <Label className="text-xs font-bold text-white">
                  Ban Reason
                </Label>
                <InputGroup className="rounded-md border border-[#1A1A1D]/50 bg-[#060607] shadow-lg shadow-black/10 transition-colors focus-within:border-accent/70">
                  <InputGroup.TextArea
                    className="min-h-24 w-full resize-none bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-gray-500/70 outline-none"
                    placeholder="Provide an optional reason for the ban"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </InputGroup>
              </TextField>
              <div className="bg-[#060607] border border-[#1A1A1D]/40 rounded-md p-4 text-sm text-gray-300 space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <ShieldCheckIcon className="text-[#EA384D]" size={16} />
                  <span>Moderation Notes</span>
                </div>
                <p className="text-xs text-gray-400">
                  Bans apply instantly and prevent the user from accessing
                  trading features until they are unbanned.
                </p>
                <p className="text-xs text-gray-500">
                  Reasons help the team keep track of enforcement history but
                  are not required.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Button
                className="bg-linear-to-r from-red-600 to-red-500 h-11 text-white font-medium border border-red-400/30 shadow-lg hover:shadow-red-600/30 transition-all"
                isPending={banUser.isPending}
                onPress={handleBan}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? null : <ProhibitIcon size={18} />}
                    {isPending ? "Banning..." : "Ban User"}
                  </>
                )}
              </Button>
              <Button
                className="bg-linear-to-r from-emerald-600 to-emerald-500 h-11 text-white font-medium border border-emerald-400/30 shadow-lg hover:shadow-emerald-600/30 transition-all"
                isPending={unbanUser.isPending}
                variant="primary"
                onPress={handleUnban}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? null : <ShieldCheckIcon size={18} />}
                    {isPending ? "Unbanning..." : "Unban User"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
