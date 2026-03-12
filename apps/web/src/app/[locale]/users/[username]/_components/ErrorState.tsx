import { cn } from "@heroui/theme";
import { motion } from "framer-motion";
import type React from "react";
import RadialGlow from "../../../_components/common/RadialGlow";

export default function ErrorState({
  icon,
  title,
  description,
  accentColor = "accent",
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  accentColor?: "accent" | "gray" | "yellow";
}) {
  const glowColor =
    accentColor === "accent"
      ? "from-accent/20 via-accent/5"
      : accentColor === "yellow"
        ? "from-yellow-500/20 via-yellow-500/5"
        : "from-gray-500/20 via-gray-500/5";

  return (
    <div className="w-full min-h-dvh flex items-center justify-center px-4 relative overflow-hidden">
      <RadialGlow className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] opacity-10" />

      <motion.div
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative"
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ duration: 0.6, type: "spring" }}
      >
        <div
          className={cn(
            "relative p-12 rounded-2xl text-center max-w-md mx-auto",
            "bg-linear-to-b from-white/4 to-accent/2",
            "before:content-[''] before:absolute before:inset-0 before:rounded-2xl before:bg-linear-to-b before:from-white/6 before:to-transparent before:-z-10",
            "after:content-[''] after:w-16 after:scale-100 after:h-0.5 after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:translate-y-px after:bg-accent after:-z-15 after:rounded-full",
            "border border-white/6",
          )}
        >
          <div
            className={cn(
              "absolute -top-px left-1/2 -translate-x-1/2 w-32 h-px",
              `bg-linear-to-r from-transparent ${glowColor} to-transparent`,
            )}
          />

          <div className="flex flex-col items-center gap-5">
            <div className="relative">
              <div
                className={cn(
                  "absolute -inset-3 rounded-full blur-xl opacity-20",
                  accentColor === "accent"
                    ? "bg-accent"
                    : accentColor === "yellow"
                      ? "bg-yellow-500"
                      : "bg-gray-500",
                )}
              />
              <div
                className={cn(
                  "relative flex items-center justify-center w-16 h-16 rounded-2xl",
                  "bg-linear-to-b from-white/10 to-white/2",
                  "border border-white/10",
                )}
              >
                {icon}
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold text-white tracking-tight">
                {title}
              </h2>
              <p className="text-[#CEDDFF]/50 text-sm leading-relaxed max-w-xs">
                {description}
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
