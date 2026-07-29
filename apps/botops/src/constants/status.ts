import type { BotStatus } from "../types/bot-status";
import type { Severity } from "../types/severity";

export const STATUS_LABELS: Record<BotStatus, string> = {
  live: "Live in lobby",
  drift: "Wrong lobby",
  idle: "Not in game",
  captcha: "Captcha",
  // Not "Cookie 401": Roblox rejects a dead cookie with a 403 as readily as a 401, so naming one
  // status code describes a subset of the state and reads as a miss on the rest.
  auth: "Cookie rejected",
  down: "Offline",
  drain: "Draining",
  unknown: "No data",
};

// Worst first — the sort key for triage, incidents and the status wall. `unknown` sits below every
// real problem but above the two states we know are fine: nothing is wrong with it as far as we can
// tell, and as far as we can tell is the whole point.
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

// "Needs a human" — what the incident inbox, the sidebar badge and the overview KPI all count.
// A draining bot is finishing its leg on purpose and a live one is fine, so neither is in here.
// Neither is `unknown`: "we cannot see it" is not "it needs you", and listing it would make the
// inbox scream about the whole fleet the moment the read model goes partial.
export const ATTENTION_STATUSES: ReadonlySet<BotStatus> = new Set([
  "down",
  "auth",
  "captcha",
  "drift",
  "idle",
]);

// Eight statuses collapsed onto four tones — in rotation, needs watching, needs a human, and no
// signal at all. Every availability strip reads through this so the fleet band and a host card
// cannot disagree.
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
