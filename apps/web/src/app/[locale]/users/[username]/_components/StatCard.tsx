import { cn } from "@heroui/react";
import type React from "react";

export default function StatCard({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative w-full grid grid-cols-[auto_1fr] gap-4 items-center",
        "bg-linear-to-b from-white/5 to-accent/3 p-5 rounded-xl backdrop-blur-md",
        "before:content-[''] before:absolute before:inset-0 before:bg-linear-to-b before:from-white/5 before:to-[#06080D]/5 before:rounded-xl before:-z-10",
        "after:content-[''] after:w-full after:scale-50 after:h-0.5 after:absolute after:bottom-0 after:translate-y-px after:bg-accent after:-z-15 after:rounded-full",
        "border border-white/6",
      )}
    >
      {icon}
      <div>
        <div className="text-white text-2xl font-bold">{children}</div>
        <p className="text-foreground/40 text-sm">{label}</p>
      </div>
    </div>
  );
}
