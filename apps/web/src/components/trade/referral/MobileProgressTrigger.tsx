"use client";

import { cn, ProgressBar } from "@heroui/react";
import { CrownIcon } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { MOBILE_TRIGGER_CONFIG } from "./constants/progress.constants";
import type { MobileProgressTriggerProps } from "./types/progress.types";
import { getProgressGoals } from "./utils/progress.utils";

export const MobileProgressTrigger: React.FC<MobileProgressTriggerProps> = ({
  currentProgress,
  isOpen,
  onOpen,
}) => {
  const t = useTranslations("REFERRAL.PROGRESS");
  const constraintsRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const PROGRESS_GOALS = getProgressGoals();

  const milestoneCount = PROGRESS_GOALS.filter(
    (goal) => currentProgress >= goal.amount,
  ).length;
  const hasActiveProgress = currentProgress > 0;
  const isComplete = milestoneCount === PROGRESS_GOALS.length;
  const currentMilestoneIndex = isComplete
    ? PROGRESS_GOALS.length - 1
    : milestoneCount;

  const currentGoal = PROGRESS_GOALS[currentMilestoneIndex];
  const previousGoal =
    currentMilestoneIndex > 0
      ? PROGRESS_GOALS[currentMilestoneIndex - 1]
      : null;
  const baseAmount = previousGoal ? previousGoal.amount : 0;
  const tierSize = currentGoal ? currentGoal.amount - baseAmount : 1;
  const currentMilestoneProgress = isComplete
    ? 100
    : Math.min(((currentProgress - baseAmount) / tierSize) * 100, 100);

  return (
    <motion.div
      ref={constraintsRef}
      className="fixed inset-0 pointer-events-none"
      style={{
        paddingTop: "4rem",
        paddingBottom: "4rem",
        zIndex: MOBILE_TRIGGER_CONFIG.Z_INDEX,
      }}
    >
      <motion.div
        drag
        className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer pointer-events-auto"
        dragConstraints={constraintsRef}
        dragElastic={0.1}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={onOpen}
        onDrag={() => {
          if (!isDragging && navigator.vibrate) {
            navigator.vibrate(50);
          }
          setIsDragging(true);
        }}
        onDragEnd={() => setIsDragging(false)}
      >
        <div
          className={cn(
            "relative flex h-12 w-20 items-center justify-between overflow-hidden rounded-full border bg-[#0F121C]/95 px-2.5 shadow-xl backdrop-blur-sm",
            isComplete ? "border-emerald-400/40" : "border-yellow-400/30",
            isOpen && "ring-2 ring-yellow-400/50",
          )}
        >
          <ProgressBar
            aria-label={t("ARIA_LABELS.CURRENT_MILESTONE_PROGRESS")}
            className="absolute inset-0"
            value={currentMilestoneProgress}
          >
            <ProgressBar.Track className="h-full w-full overflow-hidden rounded-full bg-transparent">
              <ProgressBar.Fill
                className={cn(
                  "h-full rounded-full transition-[width] duration-500 ease-out",
                  isComplete
                    ? "bg-gradient-to-r from-emerald-500/25 to-emerald-400/15"
                    : "bg-gradient-to-r from-yellow-500/25 to-amber-400/15",
                )}
              />
            </ProgressBar.Track>
          </ProgressBar>

          <CrownIcon
            className={cn(
              "relative z-10 h-4 w-4",
              hasActiveProgress ? "text-yellow-300" : "text-yellow-500/50",
            )}
            weight={isComplete ? "fill" : "regular"}
          />

          <div className="relative z-10 flex items-center gap-1">
            {PROGRESS_GOALS.map((goal, index) => {
              const isCompleted = currentProgress >= goal.amount;
              const isActive =
                !isComplete && !isCompleted && index === currentMilestoneIndex;

              return (
                <div
                  key={goal.amount}
                  className={cn(
                    "h-1.5 w-1.5 rounded-full transition-colors",
                    isCompleted && "bg-yellow-300",
                    isActive && "bg-yellow-400/60 animate-pulse",
                    !isCompleted && !isActive && "bg-white/15",
                  )}
                />
              );
            })}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
