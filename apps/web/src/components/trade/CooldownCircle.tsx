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
        "relative inline-flex shrink-0 items-center justify-center",
        className,
      )}
      style={{ height: size, width: size }}
    >
      <svg
        aria-label={`${safeValue} seconds remaining`}
        className="-rotate-90"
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
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-white/20"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          fill="transparent"
          r={radius}
          stroke="currentColor"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          strokeWidth={strokeWidth}
          className="text-white"
        />
      </svg>

      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center text-[10px] font-semibold leading-none tabular-nums text-white",
          valueClassName,
        )}
      >
        {display}
      </span>
    </div>
  );
}

export default memo(CooldownCircle);
