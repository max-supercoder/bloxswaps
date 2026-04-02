import { CrownIcon, GiftIcon, TrendUpIcon } from "@phosphor-icons/react";

export interface ProgressGoalConfig {
  amount: number;
  reward: number;
  iconName: "Gift" | "TrendingUp" | "Crown";
  color: string;
  gradient: string;
}

export const PROGRESS_GOALS_CONFIG: ProgressGoalConfig[] = [
  {
    amount: 100,
    reward: 5,
    iconName: "Gift",
    color: "#FFD700",
    gradient: "from-yellow-400/20 to-amber-600/20",
  },
  {
    amount: 500,
    reward: 15,
    iconName: "TrendingUp",
    color: "#FFA500",
    gradient: "from-orange-400/20 to-yellow-600/20",
  },
  {
    amount: 1000,
    reward: 30,
    iconName: "Crown",
    color: "#DAA520",
    gradient: "from-amber-400/20 to-yellow-700/20",
  },
];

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
