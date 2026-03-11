import type { ReactNode } from "react";

/**
 * Admin card component for consistent styling
 */
interface AdminCardProps {
  children: ReactNode;
  className?: string;
  padding?: "sm" | "md" | "lg";
}

export function AdminCard({
  children,
  className = "",
  padding = "md",
}: AdminCardProps) {
  const paddingClasses = {
    sm: "p-2 md:p-3",
    md: "p-3 md:p-4",
    lg: "p-4 md:p-6",
  };

  return (
    <div
      className={`
        bg-[#0A0A0B]
        ${paddingClasses[padding]}
        rounded-lg
        border
        border-[#1A1A1D]/30
        ${className}
      `}
    >
      {children}
    </div>
  );
}

/**
 * Admin section component for organizing content
 */
interface AdminSectionProps {
  children: ReactNode;
  className?: string;
  spacing?: "sm" | "md" | "lg";
}

export function AdminSection({
  children,
  className = "",
  spacing = "md",
}: AdminSectionProps) {
  const spacingClasses = {
    sm: "space-y-2",
    md: "space-y-4",
    lg: "space-y-6",
  };

  return (
    <div className={`${spacingClasses[spacing]} ${className}`}>{children}</div>
  );
}
