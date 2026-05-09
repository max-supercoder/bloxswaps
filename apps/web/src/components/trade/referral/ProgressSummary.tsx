import { useTranslations } from "next-intl";
import type { ProgressSummaryProps } from "./types/progress.types";

export const ProgressSummary: React.FC<ProgressSummaryProps> = ({
  totalRewardsEarned,
}) => {
  const t = useTranslations("REFERRAL.PROGRESS");

  if (totalRewardsEarned === 0) {
    return null;
  }

  return (
    <div className="flex items-center justify-between rounded-xl border border-yellow-400/25 bg-yellow-400/[0.06] px-3 py-2.5">
      <span className="text-xs font-medium text-white/70">
        {t("SUMMARY.TOTAL_REWARDS_EARNED")}
      </span>
      <span className="text-sm font-bold tabular-nums text-yellow-300">
        +{totalRewardsEarned}{" "}
        <span className="text-[11px] font-medium text-yellow-300/70">
          {t("UNITS.COINS")}
        </span>
      </span>
    </div>
  );
};
