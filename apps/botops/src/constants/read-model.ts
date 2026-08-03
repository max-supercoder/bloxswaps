import { MIN_MS } from "@bloxswaps/common";

export const BOT_STATE_KEY_PREFIX = "bot:state:";
export const BOT_CAPTCHA_KEY_PREFIX = "bot:captcha:";
export const EVENTS_STREAM_KEY = "events:stream";
export const BOT_STATE_STREAM_PATH = "/api/bot-state";

// The exact wording every surface uses for an unmeasured field — a 0 would read as a measurement
export const NOT_REPORTED = "Not reported";

// Covers both readers in one page: 80 rows on the events screen, 9 on the overview
export const EVENTS_PAGE_SIZE = 160;
export const BOT_TIMELINE_SIZE = 20;

// Floor under the bot:state stream, which already refreshes a single bot the moment it changes
export const FLEET_POLL_INTERVAL_MS = 5_000;
export const EVENTS_POLL_INTERVAL_MS = 5_000;
// A live round trip to the bot itself, so it is paced slower than the snapshots
export const LOBBY_POLL_INTERVAL_MS = 10_000;
export const AUDIT_STALE_TIME_MS = MIN_MS;
