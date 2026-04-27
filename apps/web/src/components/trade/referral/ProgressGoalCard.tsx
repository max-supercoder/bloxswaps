"use client";

import { Card, cn, ProgressBar } from "@heroui/react";
import { CheckCircleIcon } from "@phosphor-icons/react";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import type { ProgressGoalCardProps } from "./types/progress.types";

const TILE_TRANSITION = {
  type: "spring" as const,
  stiffness: 350,
  damping: 22,
};
const RING_TRANSITION = {
  type: "spring" as const,
  stiffness: 260,
  damping: 28,
};

export const ProgressGoalCard: React.FC<ProgressGoalCardProps> = ({
  goal,
  currentProgress,
  isCompleted,
  isCurrent,
}) => {
  const t = useTranslations("REFERRAL.PROGRESS");
  const prefersReducedMotion = useReducedMotion();
  const progressPercent = Math.min((currentProgress / goal.amount) * 100, 100);

  return (
    <div className="relative">
      <Card
        className={cn(
          "!rounded-xl !p-0 border bg-white/[0.02] transition-colors duration-300",
          isCompleted && "border-yellow-400/25 bg-yellow-400/[0.05]",
          !isCompleted && "border-white/5",
        )}
      >
        <Card.Content className="px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors duration-300",
                isCompleted
                  ? "bg-yellow-400/15 text-yellow-300"
                  : isCurrent
                    ? "bg-yellow-400/10 text-yellow-300/80"
                    : "bg-white/[0.04] text-white/30",
              )}
            >
              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={isCompleted ? "done" : "pending"}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  className="flex items-center justify-center"
                  exit={{ scale: 0.4, opacity: 0, rotate: 60 }}
                  initial={{ scale: 0.4, opacity: 0, rotate: -60 }}
                  transition={TILE_TRANSITION}
                >
                  {isCompleted ? (
                    <CheckCircleIcon className="h-4 w-4" weight="fill" />
                  ) : (
                    goal.icon
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "text-sm font-semibold tabular-nums",
                    isCompleted ? "text-yellow-300" : "text-white",
                  )}
                >
                  {goal.amount.toLocaleString()}
                  <span className="ml-1 text-[11px] font-medium text-white/40">
                    {t("UNITS.COINS")}
                  </span>
                </span>
                <span className="text-[11px] font-medium tabular-nums text-yellow-400/90">
                  +{goal.reward} {t("UNITS.BONUS_COINS")}
                </span>
              </div>

              {isCurrent && !isCompleted && (
                <div className="mt-1.5">
                  <ProgressBar
                    aria-label={t("ARIA_LABELS.PROGRESS_TO_AMOUNT", {
                      amount: goal.amount.toString(),
                    })}
                    value={progressPercent}
                  >
                    <ProgressBar.Track className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <ProgressBar.Fill className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-yellow-400 to-amber-500 transition-[width] duration-700 ease-out">
                        {!prefersReducedMotion && (
                          <motion.span
                            animate={{ x: ["-100%", "320%"] }}
                            className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent blur-[0.5px]"
                            transition={{
                              duration: 2.2,
                              repeat: Number.POSITIVE_INFINITY,
                              repeatDelay: 1.4,
                              ease: "easeInOut",
                            }}
                          />
                        )}
                      </ProgressBar.Fill>
                    </ProgressBar.Track>
                  </ProgressBar>
                  <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
                    <AnimatedNumber
                      decimals={0}
                      duration={0.6}
                      prefix=""
                      value={currentProgress}
                    />
                    <span>{goal.amount.toLocaleString()}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card.Content>
      </Card>

      {isCurrent && !isCompleted && (
        <motion.div
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-yellow-400/40"
          layoutId="creator-progress-active-ring"
          transition={RING_TRANSITION}
        />
      )}
    </div>
  );
};
