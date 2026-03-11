import React from "react";
import {
  ICON_MAP,
  PROGRESS_GOALS_CONFIG,
  type ProgressGoalConfig,
} from "../constants/progress.constants";
import type { ProgressGoal } from "../types/progress.types";

/**
 * Convert progress goal config to actual ProgressGoal with JSX icons
 */
export const createProgressGoalsFromConfig = (
  configs: ProgressGoalConfig[],
): ProgressGoal[] => {
  return configs.map((config) => ({
    ...config,
    icon: React.createElement(ICON_MAP[config.iconName], {
      className: "w-3 h-3",
    }),
  }));
};

/**
 * Get the actual progress goals with icons
 */
export const getProgressGoals = (): ProgressGoal[] => {
  return createProgressGoalsFromConfig(PROGRESS_GOALS_CONFIG);
};
