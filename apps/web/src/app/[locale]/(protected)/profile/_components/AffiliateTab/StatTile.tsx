import { cn } from "@heroui/react";
import AnimatedNumber from "@web/src/components/ui/common/AnimatedNumber";
import { PANEL_CQ } from "./constants";

function DotTexture() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 mask-[linear-gradient(to_right,transparent,black)] rtl:mask-[linear-gradient(to_left,transparent,black)]"
      style={{
        backgroundImage:
          "radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)",
        backgroundSize: "10px 10px",
      }}
    />
  );
}

export default function StatTile({
  action,
  className,
  decimals = 0,
  hasTexture = false,
  icon,
  label,
  value,
}: {
  action?: React.ReactNode;
  className?: string;
  decimals?: number;
  hasTexture?: boolean;
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="@container h-full">
      <div
        className={cn(
          PANEL_CQ,
          "flex h-full items-center gap-4",
          action && "flex-col items-start @2xs:flex-row @2xs:justify-between",
          className,
        )}
      >
        {hasTexture ? <DotTexture /> : null}
        <div className="relative flex w-full min-w-0 flex-1 flex-col items-start gap-3 @2xs:flex-row @2xs:items-center @2xs:gap-5 @sm:gap-7.5">
          {icon}
          <div className="flex min-w-0 flex-col gap-1">
            <AnimatedNumber
              className="font-bold text-foreground text-xl @xs:text-[25px]"
              decimals={decimals}
              duration={1.2}
              prefix=""
              value={value}
            />
            <span className="font-medium text-muted/70 text-sm">{label}</span>
          </div>
        </div>
        {action ? <div className="relative shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
