"use client";

import type {
  PricePredictionBadge,
  PricePredictionResponseDto,
} from "@bloxswaps/dto";
import { cn } from "@heroui/react";
import {
  ArrowRightIcon,
  TrendDownIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

type Props = {
  prediction: PricePredictionResponseDto | null | undefined;
  className?: string;
};

export default function ForecastBadge({ prediction, className }: Props) {
  const t = useTranslations("PAGES.VALUE_SHEET.DETAILS");
  if (!prediction) return null;

  // Keyed off the enum type (not the runtime value) — web imports dto as types only.
  const config = {
    RISING: {
      Icon: TrendUpIcon,
      label: t("FORECAST_RISING"),
      reason: t("FORECAST_RISING_REASON"),
      tone: "text-success bg-success/15",
    },
    STABLE: {
      Icon: ArrowRightIcon,
      label: t("FORECAST_STABLE"),
      reason: t("FORECAST_STABLE_REASON"),
      tone: "text-muted bg-surface-secondary",
    },
    DROPPING: {
      Icon: TrendDownIcon,
      label: t("FORECAST_DROPPING"),
      reason: t("FORECAST_DROPPING_REASON"),
      tone: "text-danger bg-danger/15",
    },
  } satisfies Record<
    PricePredictionBadge,
    { Icon: typeof TrendUpIcon; label: string; reason: string; tone: string }
  >;

  const { Icon, label, reason, tone } = config[prediction.badge];

  return (
    <span
      title={reason}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
        tone,
        className,
      )}
    >
      <Icon size={12} weight="bold" />
      {label}
    </span>
  );
}
