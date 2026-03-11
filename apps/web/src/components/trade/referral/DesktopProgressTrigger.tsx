"use client";

import { Chip, Progress, Tooltip } from "@heroui/react";
import { CaretDownIcon, CaretUpIcon, SparkleIcon } from "@phosphor-icons/react";
import CoinPile from "@web/public/images/coinPile.png";
import { motion } from "framer-motion";
import Image from "next/image";
import { useTranslations } from "next-intl";
import React from "react";
import type { DesktopProgressTriggerProps } from "./types/progress.types";

export const DesktopProgressTrigger = React.forwardRef<
  HTMLDivElement,
  DesktopProgressTriggerProps & {
    onClick?: React.MouseEventHandler<HTMLDivElement>;
  }
>(
  (
    {
      currentProgress,
      overallProgressPercentage,
      totalRewardsEarned,
      checkpoints,
      canvasRef,
      isExpanded,
      onClick,
    },
    ref,
  ) => {
    const t = useTranslations("REFERRAL.PROGRESS");

    return (
      <motion.div
        ref={ref}
        className="relative cursor-pointer select-none"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={onClick}
      >
        {/* Desktop trigger content */}
        <div className="relative group">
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
                style={{ imageRendering: "auto" }}
              />
            </div>

            {/* Background Image */}
            <div className="absolute inset-0 flex items-center justify-end pr-2">
              <Image
                alt="coin pile background"
                className="w-28 h-28 opacity-30 object-contain"
                src={CoinPile}
              />
            </div>

            <div className="relative z-10 flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <span className="text-yellow-400 font-semibold text-xs">
                    {t("HEADER.DEFAULT_TITLE")}
                  </span>
                  <span className="text-white text-[10px]">
                    {currentProgress.toLocaleString()} {t("UNITS.COINS")}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {totalRewardsEarned > 0 && (
                  <Chip
                    className="bg-yellow-400/20 text-yellow-400 font-bold"
                    size="sm"
                    startContent={<SparkleIcon className="w-2.5 h-2.5" />}
                    variant="flat"
                  >
                    +{totalRewardsEarned}
                  </Chip>
                )}
                {isExpanded ? (
                  <CaretDownIcon className="w-3 h-3 text-yellow-400" />
                ) : (
                  <CaretUpIcon className="w-3 h-3 text-yellow-400" />
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="relative z-10 mb-2">
              <Progress
                aria-label={t("ARIA_LABELS.CREATOR_CODE_PROGRESS")}
                classNames={{
                  base: "relative",
                  track:
                    "h-2.5 bg-gradient-to-r from-gray-800/50 to-gray-700/50 rounded-full shadow-inner",
                  indicator:
                    "bg-gradient-to-r from-yellow-400 via-amber-500 to-yellow-600 rounded-full relative overflow-hidden",
                }}
                value={overallProgressPercentage}
              />

              {/* Animated shine effect */}
              <div className="absolute inset-0 pointer-events-none rounded-full overflow-hidden">
                <motion.div
                  animate={{
                    x: ["-100%", "100%"],
                  }}
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  style={{
                    width: `${overallProgressPercentage}%`,
                    height: "10px",
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    repeatDelay: 3,
                    ease: "easeInOut",
                  }}
                />
              </div>

              {/* Checkpoints */}
              <div className="absolute inset-0 flex items-center">
                {checkpoints.map((checkpoint) => (
                  <div
                    key={checkpoint.amount}
                    className="absolute flex flex-col items-center"
                    style={{ left: `${checkpoint.position}%` }}
                  >
                    <Tooltip
                      classNames={{
                        content: "p-0 border-none bg-transparent shadow-none",
                      }}
                      closeDelay={0}
                      content={
                        <div className="px-2 py-1.5 bg-gradient-to-br from-[#1A1D26] to-[#0F121C] border border-yellow-500/30 rounded-lg shadow-xl">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <div className="p-0.5 rounded bg-gradient-to-br from-yellow-400/20 to-amber-600/20">
                              <div style={{ color: checkpoint.color }}>
                                {checkpoint.icon}
                              </div>
                            </div>
                            <span className="text-yellow-400 font-semibold text-xs">
                              {checkpoint.amount.toLocaleString()}
                            </span>
                          </div>
                          <div className="text-gray-300 text-[10px]">
                            +{checkpoint.reward} {t("UNITS.COINS")}
                          </div>
                          {checkpoint.isCompleted && (
                            <div className="text-green-400 text-[10px] mt-0.5">
                              ✓ {t("STATUS.COMPLETE")}
                            </div>
                          )}
                        </div>
                      }
                      delay={0}
                      placement="top"
                    >
                      <div
                        className={`relative z-10 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-300 cursor-pointer ${
                          checkpoint.isCompleted
                            ? "bg-yellow-400 border-yellow-300 shadow-lg shadow-yellow-400/50 hover:shadow-yellow-400/70"
                            : checkpoint.isActive
                              ? "bg-yellow-400/20 border-yellow-400 animate-pulse hover:bg-yellow-400/30"
                              : "bg-gray-600 border-gray-500 hover:bg-gray-500"
                        }`}
                        style={{
                          marginLeft: "-10px",
                        }}
                      >
                        {checkpoint.isCompleted ? (
                          <span className="text-black text-[10px] font-bold">
                            ✓
                          </span>
                        ) : (
                          <div
                            style={{
                              color: checkpoint.isActive
                                ? checkpoint.color
                                : "#6B7280",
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
                {Math.round(overallProgressPercentage)}
                {t("STATUS.PERCENT_COMPLETE")}
              </span>
              <span className="text-yellow-400 font-medium">
                {/* Calculate remaining to next goal */}
                {(() => {
                  const nextGoal = checkpoints.find((c) => !c.isCompleted);
                  return nextGoal
                    ? `${(nextGoal.amount - currentProgress).toLocaleString()} ${t("STATUS.TO_GO")}`
                    : t("STATUS.MAX");
                })()}
              </span>
            </div>
          </div>
        </div>
      </motion.div>
    );
  },
);

DesktopProgressTrigger.displayName = "DesktopProgressTrigger";
