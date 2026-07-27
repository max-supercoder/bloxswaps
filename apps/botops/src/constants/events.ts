import type { BotStatus } from "@botops/src/types/bot-status";
import type { EventSeverity } from "@botops/src/types/fleet-event";
import type { Density } from "@botops/src/types/preferences";

// Severity borrows four of the bot glyph shapes, picked so each shape's colour is the colour the
// row text already uses: danger square, warning triangle, info ring, muted bar. The bot labels
// never come with them — "Live in lobby" says nothing about an event — so the accessible name for
// a severity is written below.
export const EVENT_SEVERITY_MARKER: Record<EventSeverity, BotStatus> = {
  error: "down",
  warn: "captcha",
  info: "idle",
  debug: "drain",
};

export const EVENT_SEVERITY_LABEL: Record<EventSeverity, string> = {
  error: "Error",
  warn: "Warning",
  info: "Info",
  debug: "Debug",
};

// Spelled out because Tailwind never sees `text-${severity}` — same reason as STATUS_TEXT_CLASS
export const EVENT_SEVERITY_TEXT_CLASS: Record<EventSeverity, string> = {
  error: "text-danger",
  warn: "text-warning",
  info: "text-info",
  debug: "text-muted",
};

// Age · type · bot · message. The header and every row read this one template, and every track
// before the flexible one is fixed, so the virtualised body's scrollbar can never shift the two
// out of step.
export const EVENT_TABLE_COLUMNS = "64px 150px 130px 1fr";

// Mirrors --rh in globals.css. The virtualiser needs a row height as a number before any row
// exists, and event rows are single-line, so per density this is exact rather than an estimate.
export const EVENT_ROW_HEIGHT_PX: Record<Density, number> = {
  compact: 30,
  cozy: 42,
};

// Long enough that a typed word filters the buffer once, short enough to still feel immediate
export const EVENT_SEARCH_DEBOUNCE_MS = 160;

// Rows kept above and below the viewport so a fast scroll never reaches unrendered space
export const EVENT_OVERSCAN_ROWS = 8;
