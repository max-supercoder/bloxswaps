import type { BotStatus } from "../types/bot-status";
import type { Severity } from "../types/severity";

export const STATUS_LABELS: Record<BotStatus, string> = {
  live: "Live in lobby",
  drift: "Not in its server",
  idle: "Not in game",
  down: "Offline",
  unknown: "No data",
};

// Worst first. `unknown` ranks under every real problem but over the two states we know are fine.
export const STATUS_TRIAGE_RANK: Record<BotStatus, number> = {
  down: 0,
  drift: 1,
  idle: 2,
  unknown: 3,
  live: 4,
};

// "Needs a human". `unknown` is excluded, or a partial read model makes the inbox scream fleet-wide.
export const ATTENTION_STATUSES: ReadonlySet<BotStatus> = new Set([
  "down",
  "drift",
  "idle",
]);

// Every availability strip tones through this, so the fleet band and a host card cannot disagree
export const STATUS_SEVERITY: Record<BotStatus, Severity> = {
  live: "ok",
  drift: "warn",
  idle: "warn",
  down: "danger",
  unknown: "unknown",
};

// Spelled out in full because Tailwind never sees an interpolated `text-${token}` class name
export const STATUS_TEXT_CLASS: Record<BotStatus, string> = {
  live: "text-success",
  drift: "text-warning",
  idle: "text-info",
  down: "text-danger",
  unknown: "text-muted",
};

// Same reason — every threshold column, meter value and budget note colours through this
export const SEVERITY_TEXT_CLASS: Record<Severity, string> = {
  ok: "text-success",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};

// Same reason again — the avatar ring is the status read at a glance, before any label
export const STATUS_RING_CLASS: Record<BotStatus, string> = {
  live: "border-success",
  drift: "border-warning",
  idle: "border-info",
  down: "border-danger",
  unknown: "border-border",
};
