import { cn } from "@heroui/react";
import type { ReactNode } from "react";

interface PanelProps {
  children: ReactNode;
  title?: string;
  // A @phosphor-icons/react element, rendered muted to the left of the title
  icon?: ReactNode;
  meta?: string;
  action?: ReactNode;
  // For headerless panels only — a panel with a header pads its own body instead
  padded?: boolean;
  className?: string;
}

export function Panel({
  children,
  title,
  icon,
  meta,
  action,
  padded,
  className,
}: PanelProps) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-overlay",
        padded && "p-pane",
        className,
      )}
    >
      {title && (
        <div className="flex items-center gap-[9px] border-b border-separator px-pane py-[11px]">
          {icon}
          <h2 className="text-[12.5px] font-bold">{title}</h2>
          {meta && <span className="text-[10.5px] text-muted">{meta}</span>}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
