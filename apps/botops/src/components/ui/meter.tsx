import { SEVERITY_TEXT_CLASS } from "@botops/src/constants/status";
import type { Severity } from "@botops/src/types/severity";
import {
  cn,
  Label,
  MeterFill,
  MeterOutput,
  MeterRoot,
  MeterTrack,
} from "@heroui/react";

const SEVERITY_FILL: Record<
  Severity,
  "success" | "warning" | "danger" | "default"
> = {
  ok: "success",
  warn: "warning",
  danger: "danger",
  unknown: "default",
};

interface MeterProps {
  label: string;
  value: number;
  maxValue: number;
  severity: Severity;
  // Sits opposite the label — "2 of 3 left", "412 / 1000", "97.4%"
  valueLabel?: string;
  // Budget readouts stay muted; the list meters colour their value by threshold
  valueTone?: "muted" | "severity";
  note?: string;
  // Host rows keep their label and summary outside the bar, so only the track renders
  hideLabel?: boolean;
  className?: string;
}

export function Meter({
  label,
  value,
  maxValue,
  severity,
  valueLabel,
  valueTone = "muted",
  note,
  hideLabel,
  className,
}: MeterProps) {
  const track = (
    <MeterTrack className="h-[5px] rounded-full bg-surface">
      <MeterFill className="rounded-full duration-slow ease-brand" />
    </MeterTrack>
  );

  if (hideLabel) {
    return (
      <MeterRoot
        aria-label={label}
        className={className}
        color={SEVERITY_FILL[severity]}
        maxValue={maxValue}
        value={value}
      >
        {track}
      </MeterRoot>
    );
  }

  return (
    <div className={className}>
      <MeterRoot
        className="gap-[5px]"
        color={SEVERITY_FILL[severity]}
        maxValue={maxValue}
        value={value}
      >
        <Label className="text-[11.5px] font-semibold text-foreground">
          {label}
        </Label>
        {valueLabel && (
          <MeterOutput
            className={cn(
              "text-[11.5px] font-medium",
              valueTone === "muted" && "text-muted",
              valueTone === "severity" && SEVERITY_TEXT_CLASS[severity],
            )}
          >
            {valueLabel}
          </MeterOutput>
        )}
        {track}
      </MeterRoot>
      {note && <p className="mt-[5px] text-[10.5px] text-muted">{note}</p>}
    </div>
  );
}
