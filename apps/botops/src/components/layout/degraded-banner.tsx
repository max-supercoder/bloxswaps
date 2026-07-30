"use client";

import { BOT_STATE_TTL_SECONDS } from "@bloxswaps/common";
import { EASE_BRAND } from "@botops/src/constants/motion";
import { useFleet } from "@botops/src/hooks/fleet/useFleetQuery";
import { isFleetDegraded } from "@botops/src/lib/bot-status";
import { BroadcastIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";

// "Every bot is down" and "the bot service is not reporting" both leave the console with no live
// bot, and they are opposite emergencies. This banner is the second one, and it is the only thing
// standing between an operator and reading a blind console as a dead fleet — so it is full width,
// it says which of the two it is, and the roster keeps rendering underneath it with every runtime
// column admitting it has no reading.
export function DegradedBanner() {
  const { data } = useFleet();

  if (!data || !isFleetDegraded(data.bots)) return null;

  return (
    <motion.output
      animate={{ opacity: 1, y: 0 }}
      aria-live="polite"
      className="mb-[14px] flex w-full items-center gap-[11px] rounded-[8px] border border-[color-mix(in_oklab,var(--danger)_38%,var(--border))] bg-linear-to-r from-[color-mix(in_oklab,var(--danger)_10%,var(--overlay))] to-overlay px-3.5 py-[11px]"
      initial={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.2, ease: EASE_BRAND }}
    >
      <BroadcastIcon className="flex-none text-danger" size={17} />
      <div className="min-w-0">
        <div className="font-bold text-[12px]">
          The bot service is not reporting
        </div>
        <p className="mt-0.5 max-w-[92ch] text-[11.5px] text-muted leading-normal">
          Not one of the {data.bots.length} bots on the roster has published its
          state in the last {BOT_STATE_TTL_SECONDS} seconds. This is the console
          gone blind, not the fleet gone down — every runtime reading below is
          missing rather than zero, and no bot can be acted on until one
          reports. The roster itself comes from Postgres and is current.
        </p>
      </div>
    </motion.output>
  );
}
