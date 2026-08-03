import type { BotStatus } from "@botops/src/types/bot-status";
import type { EventSeverity } from "@botops/src/types/fleet-event";
import type { Density } from "@botops/src/types/preferences";

// Borrows the bot glyph shapes for their colour only — their labels say nothing about an event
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

// Spelled out because Tailwind never sees `text-${severity}`
export const EVENT_SEVERITY_TEXT_CLASS: Record<EventSeverity, string> = {
  error: "text-danger",
  warn: "text-warning",
  info: "text-info",
  debug: "text-muted",
};

export const EVENT_TABLE_COLUMNS = "64px 150px 130px 1fr";

// Mirrors --rh in globals.css — the virtualiser needs a number before any row exists
export const EVENT_ROW_HEIGHT_PX: Record<Density, number> = {
  compact: 30,
  cozy: 42,
};

export const EVENT_SEARCH_DEBOUNCE_MS = 160;
export const EVENT_OVERSCAN_ROWS = 8;
