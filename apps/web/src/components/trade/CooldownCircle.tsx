import { cn } from "@heroui/react";
import { memo } from "react";

function formatSeconds(value: number) {
  if (value >= 3600) return `${Math.ceil(value / 3600)}h`;
  if (value >= 60) return `${Math.ceil(value / 60)}m`;
  return `${value}`;
}

interface CooldownCircleProps {
  seconds: number;
  totalSeconds: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  valueClassName?: string;
}

function CooldownCircle({
  seconds,
  totalSeconds,
  size = 30,
  strokeWidth = 3,
  className,
  valueClassName,
}: CooldownCircleProps) {
  const safeTotal = Math.max(totalSeconds, 1);
  const safeValue = Math.max(0, Math.min(seconds, safeTotal));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = safeValue / safeTotal;
  const strokeDashoffset = circumference * (1 - progress);

  const display = formatSeconds(safeValue);

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center shrink-0",
        className,
      )}
      style={{ height: size, width: size }}
    >
      <div className="absolute inset-0 rounded-full bg-accent/30 ring-1 ring-accent/60 shadow-[0_1px_4px_rgba(0,0,0,0.45)]" />

      <svg
        aria-label={`${safeValue} seconds remaining`}
        className="relative z-10 -rotate-90"
        height={size}
        role="img"
        viewBox={`0 0 ${size} ${size}`}
        width={size}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="transparent"
          r={radius}
          stroke="rgba(234, 56, 77, 0.35)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="transparent"
          r={radius}
          stroke="#FFFFFF"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          strokeWidth={strokeWidth}
        />
      </svg>

      <span
        className={cn(
          "absolute inset-0 z-20 flex items-center justify-center text-[8px] leading-none font-semibold text-white tabular-nums",
          valueClassName,
        )}
      >
        {display}
      </span>
    </div>
  );
}

export default memo(CooldownCircle);
