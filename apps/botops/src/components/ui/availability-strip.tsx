import type { Severity } from "@botops/src/types/severity";
import { cn } from "@heroui/react";

export interface AvailabilityCell {
  // Stable key — the bot id on the fleet strip, the bucket label on a bot's 12-hour strip
  id: string;
  severity: Severity;
  // "9h ago" on a bot strip, "bsw_vault_04 — Offline" on the fleet strip
  title: string;
}

const CELL_CLASS: Record<Severity, string> = {
  ok: "bg-[color:color-mix(in_oklab,var(--success)_50%,var(--overlay))]",
  warn: "bg-[color:color-mix(in_oklab,var(--warning)_55%,var(--overlay))]",
  danger: "bg-[color:color-mix(in_oklab,var(--danger)_65%,var(--overlay))]",
  // No mix at all — an unmeasured cell reads as bare track, not as a dim version of a real reading
  unknown: "bg-surface",
};

const CELL_CLASS_BASE = "h-5 min-w-[3px] flex-1 rounded-[2px]";

interface AvailabilityStripProps {
  cells: AvailabilityCell[];
  // Names the strip for a reader that gets none of the colour it is drawn in
  label: string;
  // A fleet or host cell is titled "name — status", so each one is worth walking on its own. A
  // 12-hour cell is titled "9h ago" and keeps its severity in the colour alone, so there the strip
  // stays a single graphic and `label` carries the whole reading.
  namedCells?: boolean;
  // 2px on the 22-cell fleet strip, 3px on the 12-cell bot and host strips
  gapPx?: 2 | 3;
}

export function AvailabilityStrip({
  cells,
  label,
  namedCells = false,
  gapPx = 3,
}: AvailabilityStripProps) {
  const stripClass = cn(
    "flex",
    gapPx === 2 && "gap-[2px]",
    gapPx === 3 && "gap-[3px]",
  );

  // role="img" prunes the cells from the accessibility tree, so the label is the whole alternative
  if (!namedCells) {
    return (
      <div aria-label={label} className={stripClass} role="img">
        {cells.map((cell) => (
          <span
            className={cn(CELL_CLASS_BASE, CELL_CLASS[cell.severity])}
            key={cell.id}
            title={cell.title}
          />
        ))}
      </div>
    );
  }

  return (
    <ul aria-label={label} className={stripClass}>
      {cells.map((cell) => (
        <li
          className={cn(CELL_CLASS_BASE, CELL_CLASS[cell.severity])}
          key={cell.id}
          title={cell.title}
        >
          <span className="sr-only">{cell.title}</span>
        </li>
      ))}
    </ul>
  );
}
