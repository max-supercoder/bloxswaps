import { PROGRESS_GOALS } from "@bloxswaps/common";
import { CrownIcon, GiftIcon, TrendUpIcon } from "@phosphor-icons/react";

export interface ProgressGoalConfig {
  amount: number;
  reward: number;
  iconName: "Gift" | "TrendingUp" | "Crown";
  color: string;
  gradient: string;
}

// Display metadata per milestone, positionally matched to the shared PROGRESS_GOALS.
const GOAL_DISPLAY: Omit<ProgressGoalConfig, "amount" | "reward">[] = [
  {
    iconName: "Gift",
    color: "#FFD700",
    gradient: "from-yellow-400/20 to-amber-600/20",
  },
  {
    iconName: "TrendingUp",
    color: "#FFA500",
    gradient: "from-orange-400/20 to-yellow-600/20",
  },
  {
    iconName: "Crown",
    color: "#DAA520",
    gradient: "from-amber-400/20 to-yellow-700/20",
  },
];

export const PROGRESS_GOALS_CONFIG: ProgressGoalConfig[] = PROGRESS_GOALS.map(
  (goal, index) => {
    const display = GOAL_DISPLAY[index];
    if (!display)
      throw new Error(`Missing display for milestone ${goal.amount}`);
    return { ...goal, ...display };
  },
);

export const ICON_MAP = {
  Gift: GiftIcon,
  TrendingUp: TrendUpIcon,
  Crown: CrownIcon,
};

export const MAX_PROGRESS = 1000; // Maximum for visual progress bar

// Configuration for mobile trigger
export const MOBILE_TRIGGER_CONFIG = {
  SIZE: 80,
  BORDER_RADIUS: 40,
  POSITION: {
    TOP: "50%",
    RIGHT: "20px",
  },
  SHADOW:
    "0 8px 25px -5px rgba(250, 204, 21, 0.4), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
  Z_INDEX: 9999,
} as const;
