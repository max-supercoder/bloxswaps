import { MIN_MS } from "@bloxswaps/common";
import type { Bot } from "@bloxswaps/database";

// Keys apps/bot writes today. These are the only live fleet signal on the platform.
// bots:live — a SET of every bot with an open Lua socket, rewritten whole every 10s under a 90s TTL
export const LIVE_BOTS_KEY = "bots:live";
// bot:<botId>:lobby — current lobby occupancy under a 30s TTL. The count includes the bot itself
export const botLobbyKey = (botId: Bot["id"]) => `bot:${botId}:lobby`;

// bot:state:<botId> — the runtime half of a bot's read model, one hash of JSON-encoded fields under
// a 90s TTL, written by apps/bot via RedisClient.setBotState. Shape is BotStateSnapshot in
// @bloxswaps/common. A bot the producer has not reached has no hash at all, which is the signal to
// fall back to the derived record rather than an error.
export const BOT_STATE_KEY_PREFIX = "bot:state:";

// Keys ARCHITECTURE.md specifies that nothing writes yet, so the fields they would carry read as null
export const BOT_CAPTCHA_KEY_PREFIX = "bot:captcha:";
export const EVENTS_STREAM_KEY = "events:stream";

// Events read per request. The stream is capped, the screen renders 80 rows and the overview
// takes 9, so a page this size covers both without paging on every poll.
export const EVENTS_PAGE_SIZE = 160;
// Events kept on a bot's timeline panel — "last 20 events on this bot"
export const BOT_TIMELINE_SIZE = 20;

// How often the fleet and host snapshots are re-read. Bots ping every 15s and the lobby count
// expires after 30s, so a 5s poll can never be the reason a number looks stale.
export const FLEET_POLL_INTERVAL_MS = 5_000;
// The event feed is the fastest-moving surface on the console
export const EVENTS_POLL_INTERVAL_MS = 5_000;
// Lobby occupancy is a live round trip to the bot itself, so it is paced slower than the snapshots
export const LOBBY_POLL_INTERVAL_MS = 10_000;
// The audit log only changes when an operator does something
export const AUDIT_STALE_TIME_MS = MIN_MS;
