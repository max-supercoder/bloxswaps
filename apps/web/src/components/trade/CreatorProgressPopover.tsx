'use client';

import {
  Badge,
  Card,
  CardBody,
  Chip,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  Tooltip,
} from '@heroui/react';
import CoinPile from '@web/public/images/coinPile.png';
import { useAffiliateProgressQuery } from '@web/src/hooks/useAffiliateQueries';
import { useUserBalance } from '@web/src/hooks/useUserBalance';
import { useAuthStore } from '@web/src/stores/auth';
import { useReferralStore } from '@web/src/stores/referral';
import Decimal from 'decimal.js';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Crown, Gift, Sparkles, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { useProgressAnimations } from './animations/ProgressAnimations';

interface ProgressGoal {
  amount: number;
  reward: number;
  icon: React.ReactNode;
  color: string;
  gradient: string;
}

const PROGRESS_GOALS: ProgressGoal[] = [
  {
    amount: 100,
    reward: 5,
    icon: <Gift className="w-3 h-3" />,
    color: '#FFD700',
    gradient: 'from-yellow-400/20 to-amber-600/20',
  },
  {
    amount: 500,
    reward: 25,
    icon: <TrendingUp className="w-3 h-3" />,
    color: '#FFA500',
    gradient: 'from-orange-400/20 to-yellow-600/20',
  },
  {
    amount: 1000,
    reward: 50,
    icon: <Crown className="w-3 h-3" />,
    color: '#DAA520',
    gradient: 'from-amber-400/20 to-yellow-700/20',
  },
];

const MAX_PROGRESS = 1000; // Maximum for visual progress bar

export default function CreatorProgressPopover() {
  const { isAuthenticated } = useAuthStore();
  const { data: progressData } = useAffiliateProgressQuery();
  const { updateProgress } = useReferralStore();
  const { updateUserBalance } = useUserBalance();
  const [isExpanded, setIsExpanded] = useState(false);
  // const [showDevControls, setShowDevControls] = useState(process.env.NODE_ENV === 'development');
  const t = useTranslations();

  // Animation system
  const {
    canvasRef,
    triggerProgressAnimation,
    triggerCheckpointAnimation,
    triggerFinaleAnimation,
  } = useProgressAnimations();

  // Dev controls keyboard shortcut (Ctrl+Shift+A) - Only in development
  // useEffect(() => {
  //   if (process.env.NODE_ENV !== 'development') return;

  //   const handleKeyDown = (event: KeyboardEvent) => {
  //     if (event.ctrlKey && event.shiftKey && event.key === 'A') {
  //       event.preventDefault();
  //       setShowDevControls((prev) => !prev);
  //     }
  //   };

  //   window.addEventListener('keydown', handleKeyDown);
  //   return () => window.removeEventListener('keydown', handleKeyDown);
  // }, []);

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
      const { progressGained, checkpointReached } = updateProgress(currentProgress);

      // Check if all checkpoints are completed for finale
      const allCheckpointsCompleted = PROGRESS_GOALS.every(
        (goal) => currentProgress >= goal.amount
      );
      const checkpointPositions = PROGRESS_GOALS.map((goal) => (goal.amount / MAX_PROGRESS) * 100);

      // Trigger animations with slight delays for better UX
      if (checkpointReached) {
        const checkpointGoal = PROGRESS_GOALS.find((goal) => goal.amount === checkpointReached);
        const checkpointPosition = checkpointGoal
          ? (checkpointGoal.amount / MAX_PROGRESS) * 100
          : 50;

        // Update user balance when checkpoint is reached
        updateUserBalance();

        // If this completes all checkpoints, trigger finale
        if (
          allCheckpointsCompleted &&
          checkpointReached === PROGRESS_GOALS[PROGRESS_GOALS.length - 1]?.amount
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
    updateProgress,
    updateUserBalance,
    triggerProgressAnimation,
    triggerCheckpointAnimation,
    triggerFinaleAnimation,
  ]);

  // Dev control handlers
  const handleDevProgressTrigger = (amount: number) => {
    const progressPosition = (currentProgress / MAX_PROGRESS) * 100;
    triggerProgressAnimation(amount, progressPosition);
  };

  const handleDevCheckpointTrigger = (checkpoint: number) => {
    const checkpointGoal = PROGRESS_GOALS.find((goal) => goal.amount === checkpoint);
    const checkpointPosition = checkpointGoal ? (checkpointGoal.amount / MAX_PROGRESS) * 100 : 50; // fallback to center
    triggerCheckpointAnimation(checkpoint, checkpointPosition);
  };

  const handleDevFinaleTrigger = () => {
    const checkpointPositions = PROGRESS_GOALS.map((goal) => (goal.amount / MAX_PROGRESS) * 100);
    triggerFinaleAnimation(checkpointPositions);
  };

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
  const checkpoints = useMemo(() => {
    return PROGRESS_GOALS.map((goal) => ({
      ...goal,
      position: (goal.amount / MAX_PROGRESS) * 100,
      isCompleted: currentProgress >= goal.amount,
      isActive: currentGoal?.amount === goal.amount,
    }));
  }, [currentProgress, currentGoal]);

  if (!isAuthenticated) return null;

  return (
    <>
      <div className="fixed bottom-4 right-4 z-40">
        <Popover
          showArrow
          backdrop="blur"
          classNames={{
            content:
              'bg-gradient-to-br from-[#1A1D26]/95 to-[#0F121C]/95 border border-yellow-500/20 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-sm',
            base: 'z-50',
            arrow: 'border-yellow-500/30',
          }}
          isOpen={isExpanded}
          motionProps={{
            variants: {
              enter: {
                y: 0,
                opacity: 1,
                scale: 1,
                transition: {
                  duration: 0.3,
                  ease: 'easeOut',
                },
              },
              exit: {
                y: 10,
                opacity: 0,
                scale: 0.95,
                transition: {
                  duration: 0.2,
                  ease: 'easeIn',
                },
              },
            },
            initial: 'exit',
            animate: 'enter',
            exit: 'exit',
          }}
          offset={12}
          placement="top-end"
          onOpenChange={setIsExpanded}
        >
          <PopoverTrigger>
            <motion.div
              className="relative cursor-pointer"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {/* Main trigger button with always-visible progress */}
              <div className="relative group">
                {/* Main container with internal radial gradient */}
                <div
                  className="relative bg-gradient-to-br from-[#1A1D26]/90 to-[#0F121C]/90 p-3 rounded-2xl border border-yellow-500/30 shadow-lg backdrop-blur-sm min-w-[320px] overflow-hidden"
                  style={{
                    background: `
                      radial-gradient(circle at top left, rgba(250, 204, 21, 0.1) 0%, transparent 50%),
                      linear-gradient(135deg, rgba(26, 29, 38, 0.9) 0%, rgba(15, 18, 28, 0.9) 100%)
                    `,
                  }}
                >
                  {/* Animation Canvas Overlay */}
                  <div className="absolute inset-0 pointer-events-none z-20">
                    <canvas
                      ref={canvasRef}
                      className="w-full h-full"
                      style={{ imageRendering: 'auto' }}
                    />
                  </div>

                  {/* Background coin pile image */}
                  <div className="absolute inset-0 flex items-center justify-end pr-2">
                    <Image
                      alt="coin pile background"
                      className="w-28 h-28 opacity-30 object-contain"
                      src={CoinPile}
                    />
                  </div>

                  {/* Header section */}
                  <div className="relative z-10 flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col">
                        <span className="text-yellow-400 font-semibold text-xs">
                          Creator Code Progress
                        </span>
                        <span className="text-white text-[10px]">
                          {currentProgress.toLocaleString()} coins
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {totalRewardsEarned > 0 && (
                        <Chip
                          className="bg-yellow-400/20 text-yellow-400 font-bold"
                          size="sm"
                          startContent={<Sparkles className="w-2.5 h-2.5" />}
                          variant="flat"
                        >
                          +{totalRewardsEarned}
                        </Chip>
                      )}
                      {isExpanded ? (
                        <ChevronDown className="w-3 h-3 text-yellow-400" />
                      ) : (
                        <ChevronUp className="w-3 h-3 text-yellow-400" />
                      )}
                    </div>
                  </div>

                  {/* Creative Progress Bar with Checkpoints */}
                  <div className="relative z-10 mb-2">
                    {/* HeroUI Progress Bar */}
                    <Progress
                      aria-label="Creator Code progress"
                      classNames={{
                        base: 'relative',
                        track:
                          'h-2.5 bg-gradient-to-r from-gray-800/50 to-gray-700/50 rounded-full shadow-inner',
                        indicator:
                          'bg-gradient-to-r from-yellow-400 via-amber-500 to-yellow-600 rounded-full relative overflow-hidden',
                      }}
                      value={overallProgressPercentage}
                    />

                    {/* Animated shine effect overlay */}
                    <div className="absolute inset-0 pointer-events-none rounded-full overflow-hidden">
                      <motion.div
                        animate={{
                          x: ['-100%', '100%'],
                        }}
                        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                        style={{
                          width: `${overallProgressPercentage}%`,
                          height: '10px', // Match the track height
                        }}
                        transition={{
                          duration: 2,
                          repeat: Infinity,
                          repeatDelay: 3,
                          ease: 'easeInOut',
                        }}
                      />
                    </div>

                    {/* Checkpoints */}
                    <div className="absolute inset-0 flex items-center">
                      {checkpoints.map((checkpoint, index) => (
                        <div
                          key={checkpoint.amount}
                          className="absolute flex flex-col items-center"
                          style={{ left: `${checkpoint.position}%` }}
                        >
                          <Tooltip
                            classNames={{
                              content: 'p-0 border-none bg-transparent shadow-none',
                            }}
                            closeDelay={0}
                            content={
                              <div className="px-2 py-1.5 bg-gradient-to-br from-[#1A1D26] to-[#0F121C] border border-yellow-500/30 rounded-lg shadow-xl">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <div className="p-0.5 rounded bg-gradient-to-br from-yellow-400/20 to-amber-600/20">
                                    <div style={{ color: checkpoint.color }}>{checkpoint.icon}</div>
                                  </div>
                                  <span className="text-yellow-400 font-semibold text-xs">
                                    {checkpoint.amount.toLocaleString()}
                                  </span>
                                </div>
                                <div className="text-gray-300 text-[10px]">
                                  +{checkpoint.reward} coins
                                </div>
                                {checkpoint.isCompleted && (
                                  <div className="text-green-400 text-[10px] mt-0.5">
                                    ✓ Complete
                                  </div>
                                )}
                              </div>
                            }
                            delay={0}
                            placement="top"
                          >
                            {/* Checkpoint marker */}
                            <div
                              className={`relative z-10 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-300 cursor-pointer ${
                                checkpoint.isCompleted
                                  ? 'bg-yellow-400 border-yellow-300 shadow-lg shadow-yellow-400/50 hover:shadow-yellow-400/70'
                                  : checkpoint.isActive
                                    ? 'bg-yellow-400/20 border-yellow-400 animate-pulse hover:bg-yellow-400/30'
                                    : 'bg-gray-600 border-gray-500 hover:bg-gray-500'
                              }`}
                              style={{
                                marginLeft: '-10px', // Center the checkpoint
                              }}
                            >
                              {checkpoint.isCompleted ? (
                                <span className="text-black text-[10px] font-bold">✓</span>
                              ) : (
                                <div
                                  style={{
                                    color: checkpoint.isActive ? checkpoint.color : '#6B7280',
                                  }}
                                >
                                  {checkpoint.icon}
                                </div>
                              )}
                            </div>
                          </Tooltip>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick stats */}
                  <div className="relative z-10 flex justify-between items-center text-[10px]">
                    <span className="text-gray-400">
                      {Math.round(overallProgressPercentage)}% Complete
                    </span>
                    <span className="text-yellow-400 font-medium">
                      {currentGoal
                        ? `${(currentGoal.amount - currentProgress).toLocaleString()} to go`
                        : 'Max!'}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </PopoverTrigger>

          <PopoverContent className="p-0 w-80">
            <div className="p-4">
              {/* Header */}
              <Card className="mb-4 bg-gradient-to-r from-yellow-400/5 to-amber-600/5 border-yellow-500/20">
                <CardBody className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-gradient-to-br from-yellow-400/20 to-amber-600/20">
                        <Crown className="w-5 h-5 text-yellow-400" />
                      </div>
                      <div>
                        <h3 className="text-white font-bold text-lg">Creator Code Progress</h3>
                        <p className="text-gray-400 text-xs">Track your trading milestones</p>
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>

              {/* Detailed Goals */}
              <div className="space-y-3">
                <h4 className="text-white font-semibold text-sm mb-3">Trading Goals</h4>
                {PROGRESS_GOALS.map((goal, index) => {
                  const isCompleted = currentProgress >= goal.amount;
                  const isCurrent = currentGoal?.amount === goal.amount;
                  const progressToThisGoal = Math.min((currentProgress / goal.amount) * 100, 100);

                  return (
                    <Card
                      key={goal.amount}
                      className={`transition-all duration-300 ${
                        isCompleted
                          ? 'bg-gradient-to-r from-yellow-400/10 to-amber-600/10 border-yellow-500/30'
                          : isCurrent
                            ? 'bg-gradient-to-r from-yellow-400/5 to-amber-600/5 border-yellow-500/20'
                            : 'bg-gray-800/30 border-gray-700/30'
                      }`}
                    >
                      <CardBody className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <div
                              className={`p-2 rounded-lg ${
                                isCompleted
                                  ? 'bg-gradient-to-br from-yellow-400/20 to-amber-600/20'
                                  : 'bg-gray-700/50'
                              }`}
                            >
                              <div style={{ color: isCompleted ? goal.color : '#6B7280' }}>
                                {goal.icon}
                              </div>
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-semibold text-sm ${
                                    isCompleted ? 'text-yellow-400' : 'text-white'
                                  }`}
                                >
                                  {goal.amount.toLocaleString()} coins
                                </span>
                                {isCompleted && (
                                  <Badge
                                    className="bg-yellow-400 text-black"
                                    size="sm"
                                    variant="solid"
                                  >
                                    ✓
                                  </Badge>
                                )}
                              </div>
                              <Chip
                                className="bg-gray-700/50 text-gray-300"
                                size="sm"
                                variant="flat"
                              >
                                Reward: {goal.reward} bonus coins
                              </Chip>
                            </div>
                          </div>
                        </div>

                        {/* Individual goal progress */}
                        {!isCompleted && isCurrent && (
                          <div className="mt-2">
                            <Progress
                              aria-label={`Progress to ${goal.amount} coins`}
                              classNames={{
                                base: 'w-full',
                                track: 'h-1 bg-gray-700/50 rounded-full overflow-hidden',
                                indicator:
                                  'bg-gradient-to-r from-yellow-400/60 to-amber-500/60 rounded-full',
                              }}
                              value={progressToThisGoal}
                            />
                            <div className="flex justify-between text-xs mt-1">
                              <span className="text-gray-500">
                                {currentProgress.toLocaleString()}
                              </span>
                              <span className="text-gray-500">{goal.amount.toLocaleString()}</span>
                            </div>
                          </div>
                        )}
                      </CardBody>
                    </Card>
                  );
                })}
              </div>

              {/* Summary */}
              {totalRewardsEarned > 0 && (
                <Card className="mt-4 bg-gradient-to-r from-yellow-400/10 to-amber-600/10 border-yellow-500/20">
                  <CardBody className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-white text-sm font-medium">Total Rewards Earned</span>
                      <Badge
                        className="bg-yellow-400 text-black font-bold"
                        size="lg"
                        variant="solid"
                      >
                        {totalRewardsEarned} coins
                      </Badge>
                    </div>
                  </CardBody>
                </Card>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Dev Animation Controls */}
      {/* <DevAnimationControls
        isVisible={showDevControls}
        onClose={() => setShowDevControls(false)}
        onTriggerCheckpoint={handleDevCheckpointTrigger}
        onTriggerFinale={handleDevFinaleTrigger}
        onTriggerProgress={handleDevProgressTrigger}
      /> */}
    </>
  );
}
