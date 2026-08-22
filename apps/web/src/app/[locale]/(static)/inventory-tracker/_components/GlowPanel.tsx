import { cn } from "@heroui/react";
import type { ReactNode } from "react";

export const GLASS_FILL =
  "linear-gradient(132deg, rgba(22,23,32,0.45) 0%, rgba(22,23,32,0.247) 50%, rgba(22,23,32,0.45) 100%)";

export const GLASS_SURFACE =
  "rounded-[20px] border border-muted/12 backdrop-blur-3xl";

const GLOW =
  "radial-gradient(30% 60% at 20% 42%, rgba(139,92,246,0.38), transparent 72%)," +
  "radial-gradient(26% 52% at 40% 66%, rgba(56,189,248,0.28), transparent 72%)," +
  "radial-gradient(28% 55% at 62% 38%, rgba(236,72,153,0.30), transparent 72%)," +
  "radial-gradient(30% 58% at 84% 60%, rgba(99,102,241,0.26), transparent 72%)";

const GLOW_MASK =
  "radial-gradient(115% 75% at 50% 50%, #000 25%, transparent 80%)";

export const POPOVER_RESET = "z-50 bg-transparent shadow-none";

export default function GlowPanel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-[20px] bg-[#08080b] shadow-[0_28px_60px_-20px_rgba(0,0,0,0.9)]",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          backgroundImage: GLOW,
          filter: "blur(40px) saturate(1.3)",
          maskImage: GLOW_MASK,
          WebkitMaskImage: GLOW_MASK,
        }}
      />
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-0", GLASS_SURFACE)}
        style={{ backgroundImage: GLASS_FILL }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
