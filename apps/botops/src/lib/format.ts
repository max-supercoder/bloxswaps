import type { Bot } from "@bloxswaps/database";
import type { HostState } from "@botops/src/types/host-state";

const MINUTE_SECONDS = 60;
const HOUR_SECONDS = 60 * MINUTE_SECONDS;
const DAY_SECONDS = 24 * HOUR_SECONDS;

// Every timestamp in the read model is epoch milliseconds, so these take plain numbers.
export const secondsSince = (at: number, now: number) =>
  Math.max(0, Math.floor((now - at) / 1000));

export const secondsUntil = (at: number, now: number) =>
  Math.max(0, Math.floor((at - now) / 1000));

export const daysUntil = (at: number, now: number) =>
  Math.floor(secondsUntil(at, now) / DAY_SECONDS);

// "42s" · "3m" · "2h" · "4d" — the compact form every table column uses
export const formatDuration = (seconds: number) => {
  if (seconds < MINUTE_SECONDS) return `${seconds}s`;
  if (seconds < HOUR_SECONDS) return `${Math.floor(seconds / MINUTE_SECONDS)}m`;
  if (seconds < DAY_SECONDS) return `${Math.floor(seconds / HOUR_SECONDS)}h`;
  return `${Math.floor(seconds / DAY_SECONDS)}d`;
};

// "42s ago" — age columns, timelines and cell titles
export const formatAge = (seconds: number) => `${formatDuration(seconds)} ago`;

// "24 seconds ago" — the connection chip and banner spell the staleness counter out in full
export const formatSecondsAgo = (seconds: number) =>
  `${seconds} second${seconds === 1 ? "" : "s"} ago`;

// "4d left" — under a day it drops to hours so a cookie about to die never reads "0d left"
export const formatTimeLeft = (seconds: number) =>
  seconds < DAY_SECONDS
    ? `${Math.floor(seconds / HOUR_SECONDS)}h left`
    : `${Math.floor(seconds / DAY_SECONDS)}d left`;

// "HOST-C:7404" or "10.20.4.13:7404" — adbPort is nullable, so a bot without one renders bare
export const formatHostPort = (
  host: HostState["label"] | Bot["ip"],
  port: Bot["adbPort"],
) => (port === null ? host : `${host}:${port}`);

// Availability and cpu arrive as 0-100, so this only pins the decimals
export const formatPercent = (percent: number) => `${percent.toFixed(1)}%`;

export const pluralize = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;
