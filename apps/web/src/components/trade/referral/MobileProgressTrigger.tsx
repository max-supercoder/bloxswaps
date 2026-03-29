"use client";

import { ProgressBar } from "@heroui/react";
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

  // Constraint styles matching admin panel pattern with 4rem top boundary
  const constraintStyles = {
    position: "fixed" as const,
    top: 0,
    bottom: 0,
    right: 0,
    left: 0,
    width: "100vw",
    height: "calc(100dvh - 10rem)",
    pointerEvents: "none" as const,
    paddingTop: "4rem",
    paddingBottom: "4rem",
    zIndex: MOBILE_TRIGGER_CONFIG.Z_INDEX,
  };

  // Calculate milestone indicators
  const milestoneCount = PROGRESS_GOALS.filter(
    (goal) => currentProgress >= goal.amount,
  ).length;
  const hasActiveProgress = currentProgress > 0;
  const currentMilestone =
    milestoneCount < PROGRESS_GOALS.length
      ? milestoneCount + 1
      : PROGRESS_GOALS.length;

  // Calculate progress towards current active milestone
  const getCurrentMilestoneProgress = () => {
    if (milestoneCount >= PROGRESS_GOALS.length) {
      // All milestones completed
      return 100;
    }

    const currentGoal = PROGRESS_GOALS[milestoneCount];
    if (!currentGoal) {
      return 0;
    }

    const previousGoal =
      milestoneCount > 0 ? PROGRESS_GOALS[milestoneCount - 1] : null;
    const baseAmount = previousGoal ? previousGoal.amount : 0;
    const targetAmount = currentGoal.amount;
    const progressInCurrentTier = currentProgress - baseAmount;
    const tierSize = targetAmount - baseAmount;

    return Math.min((progressInCurrentTier / tierSize) * 100, 100);
  };

  const currentMilestoneProgress = getCurrentMilestoneProgress();

  return (
    <motion.div
      ref={constraintsRef}
      className="h-3/4 w-screen fixed mt-16"
      style={constraintStyles}
    >
      <motion.div
        drag
        className="absolute cursor-pointer pointer-events-auto top-1/2 right-5 -translate-y-1/2"
        dragConstraints={constraintsRef}
        dragElastic={0.1}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={onOpen}
        onDrag={() => {
          if (!isDragging) {
            // Haptic feedback on drag start
            if (navigator.vibrate) {
              navigator.vibrate(50); // Short 50ms vibration
            }
          }
          setIsDragging(true);
        }}
        onDragEnd={() => setIsDragging(false)}
      >
        {/* Modern Pill-Shaped Container */}
        <div className="relative w-20 h-12 bg-gradient-to-r from-[#1A1D26] via-[#0F121C] to-[#1A1D26] rounded-full border border-yellow-500/30 shadow-xl">
          {/* Animated Background Glow */}
          {hasActiveProgress && (
            <motion.div
              animate={{
                opacity: [0.3, 0.6, 0.3],
                scale: [1, 1.05, 1],
              }}
              className="absolute inset-0 bg-gradient-to-r from-yellow-400/20 via-amber-500/30 to-yellow-400/20 rounded-full blur-sm"
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          )}

          {/* HeroUI Progress Bar Background */}
          <div className="absolute inset-0.5">
            <ProgressBar
              aria-label={t("ARIA_LABELS.CURRENT_MILESTONE_PROGRESS")}
              className="h-full w-full [&_[data-slot=progress-bar-track]]:h-full [&_[data-slot=progress-bar-track]]:rounded-full [&_[data-slot=progress-bar-track]]:bg-gray-800/50 [&_[data-slot=progress-bar-fill]]:rounded-full [&_[data-slot=progress-bar-fill]]:bg-gradient-to-r [&_[data-slot=progress-bar-fill]]:from-yellow-400/40 [&_[data-slot=progress-bar-fill]]:via-amber-500/50 [&_[data-slot=progress-bar-fill]]:to-yellow-600/40 [&_[data-slot=progress-bar-fill]]:transition-all [&_[data-slot=progress-bar-fill]]:duration-700 [&_[data-slot=progress-bar-fill]]:ease-out"
              formatOptions={{ style: "percent" }}
              size="sm"
              value={currentMilestoneProgress}
            />
          </div>

          {/* Left Side - Crown Icon */}
          <div className="absolute left-2 top-0 bottom-0 flex items-center justify-center">
            <div className="relative">
              <CrownIcon
                className={`w-4 h-4 transition-all duration-300 ${
                  hasActiveProgress
                    ? "text-yellow-300 drop-shadow-sm"
                    : "text-yellow-500/60"
                }`}
              />
              {hasActiveProgress && (
                <motion.div
                  animate={{ scale: [1, 1.2, 1], opacity: [0, 1, 0] }}
                  className="absolute inset-0"
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <CrownIcon className="w-4 h-4 text-yellow-200/50" />
                </motion.div>
              )}
            </div>
          </div>

          {/* Right Side - Milestone Dots */}
          <div className="absolute right-2 top-0 bottom-0 flex items-center justify-center">
            <div className="flex gap-0.5">
              {PROGRESS_GOALS.map((goal, index) => {
                const isCompleted = currentProgress >= goal.amount;
                const isActive = currentMilestone === index + 1;

                return (
                  <motion.div
                    key={goal.amount}
                    animate={{ scale: 1 }}
                    className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${
                      isCompleted
                        ? "bg-green-400 shadow-sm shadow-green-400/50"
                        : isActive
                          ? "bg-yellow-400 animate-pulse"
                          : "bg-gray-600/50"
                    }`}
                    initial={{ scale: 0 }}
                    transition={{ delay: index * 0.1 }}
                    whileHover={{ scale: 1.3 }}
                  />
                );
              })}
            </div>
          </div>

          {/* Completion Crown */}
          {milestoneCount === PROGRESS_GOALS.length && (
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center border-2 border-[#1A1D26] shadow-lg"
              transition={{ duration: 2, repeat: Infinity }}
            >
              <CrownIcon className="w-2.5 h-2.5 text-white" />
            </motion.div>
          )}

          {/* Active Pulse Ring */}
          {hasActiveProgress && !isDragging && (
            <motion.div
              animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.2, 0.6] }}
              className="absolute -inset-1 border border-yellow-400/40 rounded-full"
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            />
          )}

          {/* Interaction Feedback */}
          {isOpen && (
            <motion.div
              animate={{ scale: [1, 1.1, 1], opacity: [0.8, 0.3, 0.8] }}
              className="absolute -inset-0.5 border-2 border-yellow-400 rounded-full"
              transition={{ duration: 1.5, repeat: Infinity }}
            />
          )}

          {/* Drag Feedback */}
          {isDragging && (
            <div className="absolute -inset-2 bg-yellow-400/10 rounded-full animate-ping border border-yellow-400/30" />
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
