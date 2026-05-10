import { cn } from "@heroui/react";

type GlareSweepProps = {
  /** Tint of the shine band. Default white sheen for dark/red buttons. */
  color?: string;
  /** Peak alpha at the center of the band (0–1). */
  opacity?: number;
  /** Sweep duration in seconds. */
  duration?: number;
  className?: string;
};

/**
 * Periodic shine sweep child. Drop inside any element with
 * `position: relative`; this component supplies its own clip via the inner
 * span so the parent doesn't need `overflow-hidden` (which would cut off
 * shadows / glows the parent renders outside its border).
 */
export default function GlareSweep({
  color = "255,255,255",
  opacity = 0.55,
  duration = 3.5,
  className,
}: GlareSweepProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-px overflow-hidden rounded-[inherit]",
        className,
      )}
    >
      <span
        className="absolute inset-0 bg-no-repeat"
        style={{
          backgroundImage: `linear-gradient(-45deg, transparent 60%, rgba(${color},${opacity}) 70%, transparent 100%)`,
          backgroundSize: "250% 250%",
          backgroundPosition: "-100% -100%",
          animation: `glare-sweep ${duration}s ease-in-out infinite`,
        }}
      />
    </span>
  );
}
