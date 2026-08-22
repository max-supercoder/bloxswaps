/**
 * The admin's shared chrome, ported from the panel this app replaces so the two look like one
 * product. Field styles are defined once rather than drifting between screens.
 */

export const FIELD_INPUT_CLASS =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-foreground placeholder:text-muted/70 outline-none transition-colors focus:border-accent/70";

export const FIELD_LABEL_CLASS =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-foreground/50";

export const CONTENT_STATUS_LABELS = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
} as const;

export const CONTENT_STATUS_STYLES = {
  DRAFT: "bg-default/40 text-foreground/70 border-border/50",
  IN_REVIEW: "bg-warning/10 text-warning border-warning/30",
  SCHEDULED: "bg-accent/10 text-accent border-accent/30",
  PUBLISHED: "bg-success/10 text-success border-success/30",
} as const;

export const TRANSLATION_STATUS_LABELS = {
  PENDING: "Not translated",
  MACHINE_TRANSLATED: "Needs review",
  IN_REVIEW: "In review",
  APPROVED: "Approved",
} as const;
