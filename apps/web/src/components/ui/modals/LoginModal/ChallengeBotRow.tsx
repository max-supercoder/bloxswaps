"use client";

import type { FriendChallengeBotResponseDto } from "@bloxswaps/dto";
import { Button, cn } from "@heroui/react";
import { ArrowSquareOutIcon, CheckIcon, XIcon } from "@phosphor-icons/react";
import RobloxAvatar from "@web/src/components/ui/common/RobloxAvatar";
import { motion } from "motion/react";
import { SiRoblox } from "react-icons/si";
import type { RequestState } from "./types";

export default function ChallengeBotRow({
  addLabel,
  bot,
  index,
  isLast,
  onAdd,
  state,
  statusLabel,
}: {
  addLabel: string;
  bot: FriendChallengeBotResponseDto;
  index: number;
  isLast: boolean;
  onAdd: () => void;
  state: RequestState;
  statusLabel: string;
}) {
  return (
    <motion.li
      animate={{ opacity: 1, y: 0 }}
      className="relative flex gap-3 pb-2.5 last:pb-0"
      initial={{ opacity: 0, y: 6 }}
      transition={{
        delay: index * 0.06,
        duration: 0.25,
        ease: [0.2, 0.8, 0.2, 1],
      }}
    >
      {isLast ? null : (
        <span className="absolute bottom-1 left-[13px] top-9 w-px bg-border" />
      )}

      <span
        className={cn(
          "z-10 mt-1.5 flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors duration-300",
          state === "idle" && "border-border bg-black/60 text-white/45",
          state === "received" &&
            "border-success/40 bg-success/15 text-success",
          state === "missing" && "border-accent/40 bg-accent/10 text-accent",
        )}
      >
        {state === "received" ? (
          <CheckIcon size={13} weight="bold" />
        ) : state === "missing" ? (
          <XIcon size={13} weight="bold" />
        ) : (
          index + 1
        )}
      </span>

      <div
        className={cn(
          "flex flex-1 items-center gap-3 rounded-[14px] border p-2.5 transition-colors duration-300",
          state === "idle" && "border-border bg-white/[0.02]",
          state === "received" && "border-success/25 bg-success/[0.06]",
          state === "missing" && "border-accent/25 bg-accent/[0.05]",
        )}
      >
        <RobloxAvatar
          alt={bot.name}
          className="h-9 w-9 shrink-0"
          fallback={
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface">
              <SiRoblox className="h-4 w-4 text-white/40" />
            </div>
          }
          src={bot.image ?? undefined}
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{bot.name}</p>
          <p
            className={cn(
              "truncate text-xs",
              state === "idle" && "text-white/45",
              state === "received" && "text-success",
              state === "missing" && "text-accent",
            )}
          >
            {statusLabel}
          </p>
        </div>

        <Button
          className="h-8 shrink-0 gap-1.5 rounded-[10px] border border-border bg-black/40 px-2.5 text-xs text-white/80 hover:bg-black/60"
          onPress={onAdd}
        >
          <span>{addLabel}</span>
          <ArrowSquareOutIcon size={12} />
        </Button>
      </div>
    </motion.li>
  );
}
