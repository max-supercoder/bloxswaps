import { ContentStatus, TranslationStatus } from "@bloxswaps/database";

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  [ContentStatus.DRAFT]: "Draft",
  [ContentStatus.IN_REVIEW]: "In review",
  [ContentStatus.SCHEDULED]: "Scheduled",
  [ContentStatus.PUBLISHED]: "Published",
};

// Token-based only — DESIGN.md forbids hardcoded hex in new components.
export const CONTENT_STATUS_STYLES: Record<ContentStatus, string> = {
  [ContentStatus.DRAFT]: "bg-default/40 text-white/70 border-border/50",
  [ContentStatus.IN_REVIEW]: "bg-warning/10 text-warning border-warning/30",
  [ContentStatus.SCHEDULED]: "bg-accent/10 text-accent border-accent/30",
  [ContentStatus.PUBLISHED]: "bg-success/10 text-success border-success/30",
};

export const TRANSLATION_STATUS_LABELS: Record<TranslationStatus, string> = {
  [TranslationStatus.PENDING]: "Not translated",
  [TranslationStatus.MACHINE_TRANSLATED]: "Needs review",
  [TranslationStatus.IN_REVIEW]: "In review",
  [TranslationStatus.APPROVED]: "Approved",
};

export const TRANSLATION_STATUS_STYLES: Record<TranslationStatus, string> = {
  [TranslationStatus.PENDING]: "bg-default/40 text-white/50 border-border/50",
  [TranslationStatus.MACHINE_TRANSLATED]:
    "bg-warning/10 text-warning border-warning/30",
  [TranslationStatus.IN_REVIEW]: "bg-accent/10 text-accent border-accent/30",
  [TranslationStatus.APPROVED]: "bg-success/10 text-success border-success/30",
};

export const POST_PAGE_SIZE = 20;

// Search hits the API on every change of the query key, so typing a title unthrottled is one
// request per keystroke against a `contains` scan over every translation.
export const SEARCH_DEBOUNCE_MS = 300;
