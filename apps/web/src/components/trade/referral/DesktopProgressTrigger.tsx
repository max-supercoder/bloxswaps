"use client";

import { Chip, ProgressBar, Tooltip } from "@heroui/react";
import { CaretDownIcon, CaretUpIcon, SparkleIcon } from "@phosphor-icons/react";
import CoinPile from "@web/public/images/coinPile.png";
import { motion } from "motion/react";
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
        <div className="relative group">
          <div
            className="relative min-w-[320px] overflow-hidden rounded-2xl border border-yellow-500/30 bg-gradient-to-br from-[#1A1D26]/90 to-[#0F121C]/90 p-3 shadow-lg backdrop-blur-sm"
            style={{
              background: `
                radial-gradient(circle at top left, rgba(250, 204, 21, 0.1) 0%, transparent 50%),
                linear-gradient(135deg, rgba(26, 29, 38, 0.9) 0%, rgba(15, 18, 28, 0.9) 100%)
              `,
            }}
          >
            <div className="pointer-events-none absolute inset-0 z-20">
              <canvas
                ref={canvasRef}
                className="h-full w-full"
                style={{ imageRendering: "auto" }}
              />
            </div>

            <div className="absolute inset-0 flex items-center justify-end pr-2">
              <Image
                alt="coin pile background"
                className="h-28 w-28 object-contain opacity-30"
                src={CoinPile}
              />
            </div>

            <div className="relative z-10 mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-yellow-400">
                    {t("HEADER.DEFAULT_TITLE")}
                  </span>
                  <span className="text-[10px] text-white">
                    {currentProgress.toLocaleString()} {t("UNITS.COINS")}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {totalRewardsEarned > 0 && (
                  <Chip
                    className="bg-yellow-400/20 font-bold text-yellow-400"
                    size="sm"
                  >
                    <SparkleIcon className="h-2.5 w-2.5" />+{totalRewardsEarned}
                  </Chip>
                )}
                {isExpanded ? (
                  <CaretDownIcon className="h-3 w-3 text-yellow-400" />
                ) : (
                  <CaretUpIcon className="h-3 w-3 text-yellow-400" />
                )}
              </div>
            </div>

            <div className="relative z-10 mb-2">
              <ProgressBar
                aria-label={t("ARIA_LABELS.CREATOR_CODE_PROGRESS")}
                className="relative [&_[data-slot=progress-bar-track]]:h-2.5 [&_[data-slot=progress-bar-track]]:rounded-full [&_[data-slot=progress-bar-track]]:bg-gradient-to-r [&_[data-slot=progress-bar-track]]:from-gray-800/50 [&_[data-slot=progress-bar-track]]:to-gray-700/50 [&_[data-slot=progress-bar-track]]:shadow-inner [&_[data-slot=progress-bar-fill]]:relative [&_[data-slot=progress-bar-fill]]:overflow-hidden [&_[data-slot=progress-bar-fill]]:rounded-full [&_[data-slot=progress-bar-fill]]:bg-gradient-to-r [&_[data-slot=progress-bar-fill]]:from-yellow-400 [&_[data-slot=progress-bar-fill]]:via-amber-500 [&_[data-slot=progress-bar-fill]]:to-yellow-600"
                value={overallProgressPercentage}
              />

              <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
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

              <div className="absolute inset-0 flex items-center">
                {checkpoints.map((checkpoint) => (
                  <div
                    key={checkpoint.amount}
                    className="absolute flex flex-col items-center"
                    style={{ left: `${checkpoint.position}%` }}
                  >
                    <Tooltip closeDelay={0} delay={0}>
                      <Tooltip.Trigger>
                        <div
                          className={`relative z-10 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border-2 transition-all duration-300 ${
                            checkpoint.isCompleted
                              ? "border-yellow-300 bg-yellow-400 shadow-lg shadow-yellow-400/50 hover:shadow-yellow-400/70"
                              : checkpoint.isActive
                                ? "animate-pulse border-yellow-400 bg-yellow-400/20 hover:bg-yellow-400/30"
                                : "border-gray-500 bg-gray-600 hover:bg-gray-500"
                          }`}
                          style={{ marginLeft: "-10px" }}
                        >
                          {checkpoint.isCompleted ? (
                            <span className="text-[10px] font-bold text-black">
                              âœ“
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
                      </Tooltip.Trigger>
                      <Tooltip.Content
                        className="border-none bg-transparent p-0 shadow-none"
                        placement="top"
                      >
                        <div className="rounded-lg border border-yellow-500/30 bg-gradient-to-br from-[#1A1D26] to-[#0F121C] px-2 py-1.5 shadow-xl">
                          <div className="mb-0.5 flex items-center gap-1.5">
                            <div className="rounded bg-gradient-to-br from-yellow-400/20 to-amber-600/20 p-0.5">
                              <div style={{ color: checkpoint.color }}>
                                {checkpoint.icon}
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-yellow-400">
                              {checkpoint.amount.toLocaleString()}
                            </span>
                          </div>
                          <div className="text-[10px] text-gray-300">
                            +{checkpoint.reward} {t("UNITS.COINS")}
                          </div>
                          {checkpoint.isCompleted ? (
                            <div className="mt-0.5 text-[10px] text-green-400">
                              âœ“ {t("STATUS.COMPLETE")}
                            </div>
                          ) : null}
                        </div>
                      </Tooltip.Content>
                    </Tooltip>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[10px]">
              <span className="text-gray-400">
                {Math.round(overallProgressPercentage)}
                {t("STATUS.PERCENT_COMPLETE")}
              </span>
              <span className="font-medium text-yellow-400">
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
