"use client";

import { cn } from "@heroui/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

function getParts(remaining: number) {
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining % 86_400_000) / 3_600_000),
    minutes: Math.floor((remaining % 3_600_000) / 60_000),
    seconds: Math.floor((remaining % 60_000) / 1_000),
  };
}

interface Props {
  endsAt: string | Date;
  onEnded?: () => void;
  variant?: "boxes" | "compact";
  className?: string;
}

export function GiveawayCountdown({
  endsAt,
  onEnded,
  variant = "boxes",
  className,
}: Props) {
  const t = useTranslations("GIVEAWAY.COUNTDOWN");
  const target = new Date(endsAt).getTime();
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const next = Math.max(0, target - Date.now());
      setRemaining(next);
      if (next === 0) onEnded?.();
    };
    tick();
    const interval = setInterval(tick, 1_000);
    return () => clearInterval(interval);
  }, [target, onEnded]);

  const parts = remaining === null ? null : getParts(remaining);

  if (variant === "compact") {
    if (!parts) {
      return (
        <span className={cn("font-mono text-lg text-white", className)}>—</span>
      );
    }
    const units =
      parts.days > 0
        ? [
            `${parts.days}${t("DAYS")}`,
            `${parts.hours}${t("HOURS")}`,
            `${parts.minutes}${t("MINUTES")}`,
          ]
        : parts.hours > 0
          ? [
              `${parts.hours}${t("HOURS")}`,
              `${parts.minutes}${t("MINUTES")}`,
              `${parts.seconds}${t("SECONDS")}`,
            ]
          : [
              `${parts.minutes}${t("MINUTES")}`,
              `${parts.seconds}${t("SECONDS")}`,
            ];
    return (
      <span
        className={cn(
          "font-mono text-lg font-bold tabular-nums text-white",
          className,
        )}
      >
        {units.join(" ")}
      </span>
    );
  }

  const segments = [
    { value: parts?.days, label: t("DAYS") },
    { value: parts?.hours, label: t("HOURS") },
    { value: parts?.minutes, label: t("MINUTES") },
    { value: parts?.seconds, label: t("SECONDS") },
  ];

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      {segments.map((segment) => (
        <div
          key={segment.label}
          className="flex min-w-9 flex-col items-center rounded-md bg-white/5 px-1.5 py-1"
        >
          <span className="font-mono text-sm font-semibold tabular-nums text-white">
            {segment.value === undefined
              ? "--"
              : String(segment.value).padStart(2, "0")}
          </span>
          <span className="text-[9px] font-medium uppercase tracking-wide text-white/40">
            {segment.label}
          </span>
        </div>
      ))}
    </div>
  );
}
