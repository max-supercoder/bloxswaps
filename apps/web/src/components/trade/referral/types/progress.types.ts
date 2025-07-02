export interface ProgressGoal {
  amount: number;
  reward: number;
  icon: React.ReactNode;
  color: string;
  gradient: string;
}

export interface MobileProgressTriggerProps {
  currentProgress: number;
  isOpen: boolean;
  onOpen: () => void;
}

export interface DesktopProgressTriggerProps {
  currentProgress: number;
  overallProgressPercentage: number;
  totalRewardsEarned: number;
  checkpoints: CheckpointData[];
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isExpanded: boolean;
}

export interface CheckpointData extends ProgressGoal {
  position: number;
  isCompleted: boolean;
  isActive: boolean;
}

export interface ProgressGoalCardProps {
  goal: ProgressGoal;
  currentProgress: number;
  isCompleted: boolean;
  isCurrent: boolean;
}

export interface ProgressHeaderProps {
  title?: string;
  subtitle?: string;
}

export interface ProgressSummaryProps {
  totalRewardsEarned: number;
}
