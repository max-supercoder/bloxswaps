import { cn } from "@heroui/react";

interface RadialGlowProps {
  className?: HTMLDivElement["className"];
}

export default function RadialGlow({ className }: RadialGlowProps) {
  return (
    <div
      className={cn(
        "w-40 h-40 opacity-50 absolute blur-[125.705px]",
        className,
      )}
      style={{
        transform: "translateZ(0)", // enable hardware acceleration on every isntance of radial glow
        background:
          "radial-gradient(66.49% 66.49% at 26.94% 19.89%, rgba(234, 56, 77, 0) 0%, #EA384D 43.5%)",
      }}
    />
  );
}
