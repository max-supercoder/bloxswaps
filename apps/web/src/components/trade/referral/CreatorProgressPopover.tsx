"use client";

import { Modal, Popover } from "@heroui/react";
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
              className="w-80 overflow-hidden rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-[#1A1D26]/95 to-[#0F121C]/95 p-0 shadow-2xl backdrop-blur-sm"
              offset={12}
              placement="top"
            >
              <Popover.Dialog className="p-4">
                <ProgressHeader />

                <div className="space-y-3 mt-4">
                  <h4 className="text-white font-semibold text-sm mb-3">
                    {t("TRADING_GOALS")}
                  </h4>
                  {PROGRESS_GOALS.map((goal) => {
                    const isCompleted = currentProgress >= goal.amount;
                    const isCurrent = currentGoal?.amount === goal.amount;

                    return (
                      <ProgressGoalCard
                        key={goal.amount}
                        currentProgress={currentProgress}
                        goal={goal}
                        isCompleted={isCompleted}
                        isCurrent={isCurrent}
                      />
                    );
                  })}
                </div>

                <div className="mt-4">
                  <ProgressSummary totalRewardsEarned={totalRewardsEarned} />
                </div>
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
              className="bg-black/50"
              isOpen={isMobileExpanded}
              onOpenChange={setIsMobileExpanded}
              variant="blur"
            >
              <Modal.Container
                className="mx-0 mb-0 mt-16 w-full max-w-full"
                placement="bottom"
                scroll="inside"
                size="full"
              >
                <Modal.Dialog className="relative max-h-[85vh] rounded-t-2xl border-t border-yellow-500/20 bg-gradient-to-br from-[#1A1D26]/95 to-[#0F121C]/95 shadow-2xl backdrop-blur-sm">
                  <Modal.CloseTrigger className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-[12px] text-2xl text-white/50 transition-colors hover:bg-white/5 hover:text-white" />
                  <Modal.Header className="p-4 pb-2">
                    <ProgressHeader />
                  </Modal.Header>

                  <Modal.Body className="px-4 pb-6">
                    <div className="space-y-3">
                      <h4 className="text-white font-semibold text-sm mb-3">
                        {t("TRADING_GOALS")}
                      </h4>
                      {PROGRESS_GOALS.map((goal) => {
                        const isCompleted = currentProgress >= goal.amount;
                        const isCurrent = currentGoal?.amount === goal.amount;

                        return (
                          <ProgressGoalCard
                            key={goal.amount}
                            currentProgress={currentProgress}
                            goal={goal}
                            isCompleted={isCompleted}
                            isCurrent={isCurrent}
                          />
                        );
                      })}

                      {/* Mobile Summary */}
                      <ProgressSummary
                        totalRewardsEarned={totalRewardsEarned}
                      />
                    </div>
                  </Modal.Body>
                </Modal.Dialog>
              </Modal.Container>
            </Modal.Backdrop>
          </Modal>
        </>
      )}
    </>
  );
}
