import type { BotStatus } from "../types/bot-status";
import type { Severity } from "../types/severity";

export const STATUS_LABELS: Record<BotStatus, string> = {
  live: "Live in lobby",
  drift: "Wrong lobby",
  idle: "Not in game",
  captcha: "Captcha",
  // Not "Cookie 401" — Roblox rejects a dead cookie with a 403 as readily as a 401
  auth: "Cookie rejected",
  down: "Offline",
  drain: "Draining",
  unknown: "No data",
};

// Worst first. `unknown` ranks under every real problem but over the two states we know are fine.
export const STATUS_TRIAGE_RANK: Record<BotStatus, number> = {
  down: 0,
  auth: 1,
  captcha: 2,
  drift: 3,
  idle: 4,
  unknown: 5,
  drain: 6,
  live: 7,
};

// "Needs a human". `unknown` is excluded, or a partial read model makes the inbox scream fleet-wide.
export const ATTENTION_STATUSES: ReadonlySet<BotStatus> = new Set([
  "down",
  "auth",
  "captcha",
  "drift",
  "idle",
]);

// Every availability strip tones through this, so the fleet band and a host card cannot disagree
export const STATUS_SEVERITY: Record<BotStatus, Severity> = {
  live: "ok",
  drain: "ok",
  drift: "warn",
  idle: "warn",
  captcha: "warn",
  auth: "danger",
  down: "danger",
  unknown: "unknown",
};

// Spelled out in full because Tailwind never sees an interpolated `text-${token}` class name
export const STATUS_TEXT_CLASS: Record<BotStatus, string> = {
  live: "text-success",
  drift: "text-warning",
  idle: "text-info",
  captcha: "text-warning",
  auth: "text-danger",
  down: "text-danger",
  drain: "text-muted",
  unknown: "text-muted",
};

// Same reason — every threshold column, meter value and budget note colours through this
export const SEVERITY_TEXT_CLASS: Record<Severity, string> = {
  ok: "text-success",
  warn: "text-warning",
  danger: "text-danger",
  unknown: "text-muted",
};
