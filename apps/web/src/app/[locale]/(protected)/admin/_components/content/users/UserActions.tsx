"use client";

import { Button, Card, cn, InputGroup, Label, TextField } from "@heroui/react";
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
        <Card className="bg-linear-to-br from-[#0A0A0B] to-[#1A1A1D]/20 border border-border/50 shadow-2xl shadow-black/25">
          <div className="p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-linear-to-r from-accent/20 to-[#D31027]/20 rounded-lg">
                  <ShieldCheckIcon className="text-accent text-xl" size={24} />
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
                  Reason (required for ban)
                </Label>
                <InputGroup className="rounded-md border border-border/50 bg-background shadow-lg shadow-black/10 transition-colors focus-within:border-accent/70">
                  <InputGroup.TextArea
                    className="min-h-24 w-full resize-none bg-transparent px-3 py-2.5 text-sm text-white placeholder:text-gray-500/70 outline-none"
                    placeholder="Describe why this user is being banned"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </InputGroup>
              </TextField>
              <div className="bg-background border border-border/40 rounded-md p-4 text-sm text-gray-300 space-y-2">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <ShieldCheckIcon className="text-accent" size={16} />
                  <span>Moderation Notes</span>
                </div>
                <p className="text-xs text-gray-400">
                  Bans apply instantly and prevent the user from accessing
                  trading features until they are unbanned.
                </p>
                <p className="text-xs text-gray-500">
                  Reasons help the team keep track of enforcement history but
                  are not required to submit.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Button
                aria-busy={unbanUser.isPending}
                aria-label="Unban user"
                className={cn(
                  "h-11 font-medium",
                  "bg-linear-to-r from-emerald-600 to-emerald-500 text-white",
                  "border border-emerald-400/30 shadow-lg",
                  "hover:shadow-emerald-600/30 transition-all",
                )}
                isDisabled={banUser.isPending}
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
              <Button
                aria-busy={banUser.isPending}
                aria-label="Ban user"
                className={cn(
                  "h-11 font-medium",
                  "bg-transparent text-red-300",
                  "border border-red-500/40",
                  "hover:bg-red-500/10 hover:text-red-200 hover:border-red-500/60",
                  "transition-all",
                )}
                isDisabled={unbanUser.isPending}
                isPending={banUser.isPending}
                variant="ghost"
                onPress={handleBan}
              >
                {({ isPending }) => (
                  <>
                    {isPending ? null : <ProhibitIcon size={18} />}
                    {isPending ? "Banning..." : "Ban User"}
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
