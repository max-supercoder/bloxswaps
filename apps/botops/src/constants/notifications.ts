import type { BotStatus } from "@botops/src/types/bot-status";

// Every key the push feature owns lives under this, so a flush of the read model leaves it alone
export const PUSH_KEY_PREFIX = "botops:push:";
// Browser subscriptions must outlive a task restart or every operator silently stops being notified
export const PUSH_SUBSCRIPTIONS_KEY = `${PUSH_KEY_PREFIX}subscriptions`;

// How long a push service holds an undelivered notification for a device that is offline. Longer
// than this and an operator wakes up to an alert about a bot that was fixed hours ago.
export const PUSH_NOTIFICATION_TTL_SECONDS = 30 * 60;

// VAPID needs a contact the push service can complain to; WEB_PUSH_SUBJECT overrides it
export const DEFAULT_PUSH_SUBJECT = "mailto:contact@bloxswaps.com";

// Socket timeout per delivery. Node leaves it unbounded, and the sweep skips itself while one is
// still running, so a push service that accepts the connection and goes quiet stops every alert.
export const PUSH_REQUEST_TIMEOUT_MS = 10_000;

// The sweep exists because a bot that dies without publishing leaves no snapshot and no event —
// see deriveBotStatus. It is one Redis read plus one roster read, so it can be this frequent.
export const ALERT_SWEEP_INTERVAL_MS = 60_000;

// One notification per bot per window. Whoever wins `SET NX EX` sends, so this is also what stops
// a second botops task sending its own copy of the same alert.
export const BOT_ALERT_COOLDOWN_SECONDS = 30 * 60;
// Claimed BEFORE the cookies are checked, not after: winning it means this sweep owns the live
// Roblox calls for that bot, so a clean answer paces the next check too.
export const COOKIE_ALERT_COOLDOWN_SECONDS = 30 * 60;
// A host outage is one incident — re-paging every half hour while someone is on it is the noise
// that made the Discord webhook useless.
export const HOST_ALERT_COOLDOWN_SECONDS = 60 * 60;

// Bots failing on one host before it reads as the host's fault rather than each bot's
export const HOST_ROLLUP_THRESHOLD = 3;
// How long a rolled-up host keeps its own bots quiet. Without it, one bot recovering drops the
// group under the threshold and the ones still broken start paging one by one.
export const HOST_ROLLUP_WINDOW_SECONDS = 10 * 60;
// A host notification names this many bots; past it the list is longer than the tray shows
export const HOST_ALERT_NAME_LIMIT = 4;

// Pages a human on its own. `drift` is deliberately absent — it self-heals on the next restart.
export const ALERT_STATUSES: ReadonlySet<BotStatus> = new Set(["down"]);

// Counted toward its host too: `unknown` is a bot that stopped publishing, which alone proves
// nothing, but several at once on one host is exactly what a dead host looks like.
export const HOST_TROUBLE_STATUSES: ReadonlySet<BotStatus> = new Set([
  "down",
  "unknown",
]);

// Roblox is only asked about a bot's cookies when it is failing to be where it should be. `drift`
// is in a game, just the wrong one, so it is never a credential problem.
export const COOKIE_SUSPECT_STATUSES: ReadonlySet<BotStatus> = new Set([
  "down",
  "idle",
]);
