import { MIN_MS } from "@bloxswaps/common";

// One hash of JSON-encoded BotStateSnapshot fields under a 90s TTL — no hash means unmeasured
export const BOT_STATE_KEY_PREFIX = "bot:state:";

// This console's SSE endpoint for apps/bot's `bot:state` deltas — one { botId } per message
export const BOT_STATE_STREAM_PATH = "/api/bot-state";

// Keys ARCHITECTURE.md specifies that nothing writes yet, so the fields they would carry read as null
export const BOT_CAPTCHA_KEY_PREFIX = "bot:captcha:";
export const EVENTS_STREAM_KEY = "events:stream";

// The events screen renders 80 rows and the overview takes 9, so one page covers both
export const EVENTS_PAGE_SIZE = 160;
// Events kept on a bot's timeline panel — "last 20 events on this bot"
export const BOT_TIMELINE_SIZE = 20;

// Floor under the bot:state stream, which already refreshes a single bot the moment it changes
export const FLEET_POLL_INTERVAL_MS = 5_000;
// The event feed is the fastest-moving surface on the console
export const EVENTS_POLL_INTERVAL_MS = 5_000;
// Lobby occupancy is a live round trip to the bot itself, so it is paced slower than the snapshots
export const LOBBY_POLL_INTERVAL_MS = 10_000;
// The audit log only changes when an operator does something
export const AUDIT_STALE_TIME_MS = MIN_MS;
