import { Badge, Card, CardBody, Chip, Progress } from "@heroui/react";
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
      <CardBody className="p-4">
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
                {t("STATUS.REWARD")} {goal.reward} {t("UNITS.BONUS_COINS")}
              </Chip>
            </div>
          </div>
        </div>

        {/* Individual goal progress - only show for current goal */}
        {!isCompleted && isCurrent && (
          <div className="mt-2">
            <Progress
              aria-label={t("ARIA_LABELS.PROGRESS_TO_AMOUNT", {
                amount: goal.amount.toString(),
              })}
              classNames={{
                base: "w-full",
                track: "h-1 bg-gray-700/50 rounded-full overflow-hidden",
                indicator:
                  "bg-gradient-to-r from-yellow-400/60 to-amber-500/60 rounded-full",
              }}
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
      </CardBody>
    </Card>
  );
};
