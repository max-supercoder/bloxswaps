/**
 * The admin's shared chrome, ported from the panel this app replaces so the two look like one
 * product. Field styles are defined once rather than drifting between screens.
 */

export const FIELD_INPUT_CLASS =
  "w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-xs text-foreground placeholder:text-muted/70 outline-none transition-colors focus:border-accent/70";

export const FIELD_LABEL_CLASS =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-foreground/50";

/**
 * The primary action on a list screen. HeroUI's Button renders react-aria's `<button>`, which
 * cannot carry an href, so an action that navigates styles a Link with this rather than standing a
 * second button vocabulary next to the first.
 */
export const PRIMARY_ACTION_CLASS =
  "inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent px-4 py-2.5 font-bold text-accent-foreground text-xs transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2";

/// A bordered region on a content screen. Shared so a panel is the same object on every screen.
export const PANEL_CLASS = "rounded-lg border border-border/40 bg-surface/30";

export const CONTENT_STATUS_LABELS = {
  DRAFT: "Draft",
  IN_REVIEW: "In review",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
} as const;

/// A scheduled post whose time has passed and which is still scheduled — something is refusing to
/// publish it. Deliberately not a status of its own: the post really is still SCHEDULED, and the
/// reason lives in the publish guards rather than in a column.
export const OVERDUE_LABEL = "Overdue";
export const OVERDUE_STYLE = "bg-warning/10 text-warning border-warning/30";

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

export const TRANSLATION_STATUS_STYLES = {
  PENDING: "bg-default/40 text-foreground/50 border-border/50",
  MACHINE_TRANSLATED: "bg-warning/10 text-warning border-warning/30",
  IN_REVIEW: "bg-accent/10 text-accent border-accent/30",
  APPROVED: "bg-success/10 text-success border-success/30",
} as const;

/**
 * Text colours the editor offers. `value` is what gets written to the document — a CSS variable,
 * so a future light theme reskins existing content instead of leaving hardcoded hex in the JSON —
 * and null means no colour mark at all. `swatch` is what the picker paints, which is why Body has
 * one despite writing nothing.
 */
export const EDITOR_TEXT_COLORS = [
  { label: "Body", value: null, swatch: "var(--color-foreground)" },
  { label: "Muted", value: "var(--color-muted)", swatch: "var(--color-muted)" },
  {
    label: "Accent",
    value: "var(--color-accent)",
    swatch: "var(--color-accent)",
  },
  {
    label: "Success",
    value: "var(--color-success)",
    swatch: "var(--color-success)",
  },
  {
    label: "Warning",
    value: "var(--color-warning)",
    swatch: "var(--color-warning)",
  },
] as const;

export const LINK_REL_OPTIONS = [
  "dofollow",
  "nofollow",
  "sponsored",
  "ugc",
] as const;

export type LinkRel = (typeof LINK_REL_OPTIONS)[number];
