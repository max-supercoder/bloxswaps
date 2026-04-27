import { cn } from "@heroui/react";

interface BorderGlowProps {
  /** Visible portion of the border, 0..1. */
  progress: number;
  /** Border radius (in px) — must match the parent surface. */
  radius?: number;
  /** Stroke thickness (in px). */
  thickness?: number;
  /** OKLCH/hex/rgb colour string for the visible arc. Defaults to white. */
  color?: string;
  /** OKLCH/hex/rgb colour string for the muted track. */
  trackColor?: string;
  /** Soft drop-shadow glow colour. Pass null to disable the glow. */
  glow?: string | null;
  /** Glow blur radius in px (rendered as two stacked shadows). */
  glowSize?: number;
  /** Centre angle of the visible arc, in degrees from 12 o'clock. */
  startAngle?: number;
  className?: string;
}

const RING_MASK =
  "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)";

/**
 * Renders a glowing border ring as an absolute overlay, with a `progress`-driven
 * arc that drains symmetrically around the supplied centre angle (top by default).
 * Uses a conic-gradient + mask-composite trick so the "border" follows whatever
 * border-radius the host element has.
 */
export function BorderGlow({
  progress,
  radius = 6,
  thickness = 1.5,
  color = "oklch(1 0 0 / 0.95)",
  trackColor = "oklch(1 0 0 / 0.12)",
  glow = "oklch(1 0 0 / 0.7)",
  glowSize = 6,
  startAngle = 0,
  className,
}: BorderGlowProps) {
  const safeProgress = Math.max(0, Math.min(progress, 1));
  const sweep = safeProgress * 360;
  const from = startAngle - sweep / 2;

  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 transition-opacity duration-500",
        className,
      )}
      style={{
        borderRadius: radius,
        padding: thickness,
        background: `conic-gradient(from ${from}deg, ${color} 0 ${sweep}deg, ${trackColor} ${sweep}deg 360deg)`,
        WebkitMask: RING_MASK,
        WebkitMaskComposite: "xor",
        mask: RING_MASK,
        maskComposite: "exclude",
        filter: glow
          ? `drop-shadow(0 0 ${glowSize}px ${glow}) drop-shadow(0 0 ${glowSize * 2}px ${glow})`
          : undefined,
      }}
    />
  );
}
