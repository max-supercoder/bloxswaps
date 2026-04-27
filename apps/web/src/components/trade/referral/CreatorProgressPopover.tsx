"use client";

import { cn, Modal, Popover } from "@heroui/react";
import { useAffiliateProgressQuery } from "@web/src/hooks/user/useAffiliateQueries";
import { useUserBalance } from "@web/src/hooks/user/useUserBalance";
import { useIsMobile } from "@web/src/hooks/util/useDeviceType";
import { useAuthStore } from "@web/src/stores/auth";
import { useReferralStore } from "@web/src/stores/referral";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  DesktopProgressTrigger,
  MobileProgressTrigger,
  ProgressGoalCard,
  ProgressHeader,
  ProgressSummary,
} from ".";
import { useProgressAnimations } from "./animations/ProgressAnimations";
import { MAX_PROGRESS } from "./constants/progress.constants";
import type { CheckpointData } from "./types/progress.types";
import { getProgressGoals } from "./utils/progress.utils";

// Stable reference — no need to recreate on every render
const PROGRESS_GOALS = getProgressGoals();

export default function CreatorProgressPopover() {
  const { user } = useAuthStore();
  const { data: progressData, isPending: isProgressLoading } =
    useAffiliateProgressQuery();
  const { updateProgress } = useReferralStore();
  const { updateUserBalance } = useUserBalance();
  const [isDesktopExpanded, setIsDesktopExpanded] = useState(false);
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const t = useTranslations("REFERRAL.PROGRESS");
  const isMobile = useIsMobile();

  // Animation system
  const {
    canvasRef,
    triggerProgressAnimation,
    triggerCheckpointAnimation,
    triggerFinaleAnimation,
  } = useProgressAnimations();

  // Initialize canvas size
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width || 320;
      canvas.height = rect.height || 100;
    };

    // Initial size
    resizeCanvas();

    // Handle resize
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas.parentElement || canvas);

    return () => {
      resizeObserver.disconnect();
    };
  }, [canvasRef]);

  const currentProgress = useMemo(() => {
    if (!progressData?.totalTradeValue) return 0;
    return new Decimal(progressData.totalTradeValue).toNumber();
  }, [progressData]);

  // Track progress changes and trigger animations
  useEffect(() => {
    if (currentProgress > 0) {
      const { progressGained, checkpointReached } =
        updateProgress(currentProgress);

      // Check if all checkpoints are completed for finale
      const allCheckpointsCompleted = PROGRESS_GOALS.every(
        (goal) => currentProgress >= goal.amount,
      );
      const checkpointPositions = PROGRESS_GOALS.map(
        (goal) => (goal.amount / MAX_PROGRESS) * 100,
      );

      // Trigger animations with slight delays for better UX
      if (checkpointReached) {
        const checkpointGoal = PROGRESS_GOALS.find(
          (goal) => goal.amount === checkpointReached,
        );
        const checkpointPosition = checkpointGoal
          ? (checkpointGoal.amount / MAX_PROGRESS) * 100
          : 50;

        // Update user balance when checkpoint is reached
        updateUserBalance();

        // If this completes all checkpoints, trigger finale
        if (
          allCheckpointsCompleted &&
          checkpointReached ===
            PROGRESS_GOALS[PROGRESS_GOALS.length - 1]?.amount
        ) {
          setTimeout(() => {
            triggerFinaleAnimation(checkpointPositions);
          }, 300);
        } else {
          setTimeout(() => {
            triggerCheckpointAnimation(checkpointReached, checkpointPosition);
          }, 300);
        }
      } else if (progressGained > 0) {
        // For regular progress, animate at the current progress position
        const progressPosition = (currentProgress / MAX_PROGRESS) * 100;
        setTimeout(() => {
          triggerProgressAnimation(progressGained, progressPosition);
        }, 200);
      }
    }
  }, [
    currentProgress,
    triggerCheckpointAnimation,
    triggerFinaleAnimation,
    triggerProgressAnimation,
    updateProgress,
    updateUserBalance,
  ]);

  const currentGoal = useMemo(() => {
    return (
      PROGRESS_GOALS.find((goal) => currentProgress < goal.amount) ||
      PROGRESS_GOALS[PROGRESS_GOALS.length - 1]
    );
  }, [currentProgress]);

  const completedGoals = useMemo(() => {
    return PROGRESS_GOALS.filter((goal) => currentProgress >= goal.amount);
  }, [currentProgress]);

  const overallProgressPercentage = useMemo(() => {
    return Math.min((currentProgress / MAX_PROGRESS) * 100, 100);
  }, [currentProgress]);

  const totalRewardsEarned = useMemo(() => {
    return completedGoals.reduce((total, goal) => total + goal.reward, 0);
  }, [completedGoals]);

  // Calculate checkpoint positions (as percentages)
  const checkpoints: CheckpointData[] = useMemo(() => {
    return PROGRESS_GOALS.map((goal) => ({
      ...goal,
      position: (goal.amount / MAX_PROGRESS) * 100,
      isCompleted: currentProgress >= goal.amount,
      isActive: currentGoal?.amount === goal.amount,
    }));
  }, [currentProgress, currentGoal]);

  // this is a typeguard to ensure that the user is not null
  if (!user) return null;

  // if the user has not applied a code or if the user completed all tasks
  if (
    !user.appliedCode?.length ||
    completedGoals.length === PROGRESS_GOALS.length ||
    isProgressLoading
  ) {
    return null;
  }

  return (
    <>
      {/* Desktop Popover - Only show on desktop */}
      {!isMobile && (
        <div className="fixed bottom-4 right-4 z-40">
          <Popover
            isOpen={isDesktopExpanded}
            onOpenChange={setIsDesktopExpanded}
          >
            <Popover.Trigger>
              <DesktopProgressTrigger
                canvasRef={canvasRef}
                checkpoints={checkpoints}
                currentProgress={currentProgress}
                isExpanded={isDesktopExpanded}
                overallProgressPercentage={overallProgressPercentage}
                totalRewardsEarned={totalRewardsEarned}
              />
            </Popover.Trigger>

            <Popover.Content
              className="relative w-80 overflow-hidden rounded-2xl border border-yellow-400/20 bg-gradient-to-br from-[#1A1D26]/95 to-[#0F121C]/95 p-0 shadow-2xl backdrop-blur-sm"
              offset={12}
              placement="top"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_50%_-20%,_rgba(250,204,21,0.18),_transparent_65%)]" />
              <Popover.Dialog className="relative space-y-3 p-3">
                <ProgressHeader />

                <div>
                  <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-white/40">
                    {t("TRADING_GOALS")}
                  </h4>
                  <div className="space-y-1.5">
                    {PROGRESS_GOALS.map((goal, index) => {
                      const isCompleted = currentProgress >= goal.amount;
                      const isCurrent = currentGoal?.amount === goal.amount;
                      const previousCompleted =
                        index > 0 &&
                        currentProgress >=
                          (PROGRESS_GOALS[index - 1]?.amount ?? 0);

                      return (
                        <div key={goal.amount} className="relative">
                          {index > 0 && (
                            <div
                              className={cn(
                                "pointer-events-none absolute -top-1.5 left-[26px] h-1.5 w-px -translate-x-1/2 transition-colors duration-500",
                                previousCompleted
                                  ? "bg-yellow-300/60"
                                  : "bg-white/15",
                              )}
                            />
                          )}
                          <ProgressGoalCard
                            currentProgress={currentProgress}
                            goal={goal}
                            isCompleted={isCompleted}
                            isCurrent={isCurrent}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <ProgressSummary totalRewardsEarned={totalRewardsEarned} />
              </Popover.Dialog>
            </Popover.Content>
          </Popover>
        </div>
      )}

      {/* Mobile Trigger - Draggable CircularProgress */}
      {isMobile && (
        <>
          <MobileProgressTrigger
            currentProgress={currentProgress}
            isOpen={isMobileExpanded}
            onOpen={() => setIsMobileExpanded(true)}
          />

          <Modal>
            <Modal.Backdrop
              className="bg-black/60"
              isOpen={isMobileExpanded}
              onOpenChange={setIsMobileExpanded}
              variant="blur"
            >
              <Modal.Container
                className="!p-0 !w-full sm:!w-full"
                placement="bottom"
              >
                <Modal.Dialog className="relative w-full overflow-hidden !rounded-t-2xl !rounded-b-none !p-0 border-t border-yellow-400/20 bg-gradient-to-br from-[#1A1D26]/97 to-[#0F121C]/97 shadow-2xl backdrop-blur-md sm:!max-w-md">
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_50%_-10%,_rgba(250,204,21,0.18),_transparent_65%)]" />

                  <div className="relative flex justify-center pt-2 pb-1">
                    <div className="h-1 w-10 rounded-full bg-white/15" />
                  </div>
                  <Modal.CloseTrigger className="top-3 right-3 z-10" />

                  <div className="relative space-y-3 px-4 pt-2 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
                    <ProgressHeader />

                    <div>
                      <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-white/40">
                        {t("TRADING_GOALS")}
                      </h4>
                      <div className="space-y-1.5">
                        {PROGRESS_GOALS.map((goal, index) => {
                          const isCompleted = currentProgress >= goal.amount;
                          const isCurrent = currentGoal?.amount === goal.amount;
                          const previousCompleted =
                            index > 0 &&
                            currentProgress >=
                              (PROGRESS_GOALS[index - 1]?.amount ?? 0);

                          return (
                            <div key={goal.amount} className="relative">
                              {index > 0 && (
                                <div
                                  className={cn(
                                    "pointer-events-none absolute -top-1.5 left-[26px] h-1.5 w-px -translate-x-1/2 transition-colors duration-500",
                                    previousCompleted
                                      ? "bg-yellow-300/60"
                                      : "bg-white/15",
                                  )}
                                />
                              )}
                              <ProgressGoalCard
                                currentProgress={currentProgress}
                                goal={goal}
                                isCompleted={isCompleted}
                                isCurrent={isCurrent}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <ProgressSummary totalRewardsEarned={totalRewardsEarned} />
                  </div>
                </Modal.Dialog>
              </Modal.Container>
            </Modal.Backdrop>
          </Modal>
        </>
      )}
    </>
  );
}
