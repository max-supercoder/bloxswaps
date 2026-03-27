import { Badge, Card, Chip, ProgressBar } from "@heroui/react";
import { useTranslations } from "next-intl";
import type { ProgressGoalCardProps } from "./types/progress.types";

export const ProgressGoalCard: React.FC<ProgressGoalCardProps> = ({
  goal,
  currentProgress,
  isCompleted,
  isCurrent,
}) => {
  const t = useTranslations("REFERRAL.PROGRESS");
  const progressToThisGoal = Math.min(
    (currentProgress / goal.amount) * 100,
    100,
  );

  return (
    <Card
      className={`transition-all duration-300 ${
        isCompleted
          ? "bg-gradient-to-r from-yellow-400/10 to-amber-600/10 border-yellow-500/30"
          : isCurrent
            ? "bg-gradient-to-r from-yellow-400/5 to-amber-600/5 border-yellow-500/20"
            : "bg-gray-800/30 border-gray-700/30"
      }`}
    >
      <Card.Content className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg ${
                isCompleted
                  ? "bg-gradient-to-br from-yellow-400/20 to-amber-600/20"
                  : "bg-gray-700/50"
              }`}
            >
              <div style={{ color: isCompleted ? goal.color : "#6B7280" }}>
                {goal.icon}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`font-semibold text-sm ${
                    isCompleted ? "text-yellow-400" : "text-white"
                  }`}
                >
                  {goal.amount.toLocaleString()} {t("UNITS.COINS")}
                </span>
                {isCompleted && (
                  <Badge className="bg-yellow-400 text-black" size="sm">
                    ✓
                  </Badge>
                )}
              </div>
              <Chip className="bg-gray-700/50 text-gray-300" size="sm">
                {t("STATUS.REWARD")} {goal.reward} {t("UNITS.BONUS_COINS")}
              </Chip>
            </div>
          </div>
        </div>

        {/* Individual goal progress - only show for current goal */}
        {!isCompleted && isCurrent && (
          <div className="mt-2">
            <ProgressBar
              aria-label={t("ARIA_LABELS.PROGRESS_TO_AMOUNT", {
                amount: goal.amount.toString(),
              })}
              className="w-full [&_[data-slot=progress-bar-track]]:h-1 [&_[data-slot=progress-bar-track]]:overflow-hidden [&_[data-slot=progress-bar-track]]:rounded-full [&_[data-slot=progress-bar-track]]:bg-gray-700/50 [&_[data-slot=progress-bar-fill]]:rounded-full [&_[data-slot=progress-bar-fill]]:bg-gradient-to-r [&_[data-slot=progress-bar-fill]]:from-yellow-400/60 [&_[data-slot=progress-bar-fill]]:to-amber-500/60"
              value={progressToThisGoal}
            />
            <div className="flex justify-between text-xs mt-1">
              <span className="text-gray-500">
                {currentProgress.toLocaleString()}
              </span>
              <span className="text-gray-500">
                {goal.amount.toLocaleString()}
              </span>
            </div>
          </div>
        )}
      </Card.Content>
    </Card>
  );
};
