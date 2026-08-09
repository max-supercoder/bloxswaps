export const BOT_STATE_KEY_PREFIX = "bot:state:";
export const BOT_STATE_STREAM_PATH = "/api/bot-state";

// The exact wording every surface uses for an unmeasured field — a 0 would read as a measurement
export const NOT_REPORTED = "Not reported";

// Floor under the bot:state stream, which already refreshes a single bot the moment it changes
export const FLEET_POLL_INTERVAL_MS = 5_000;
// A live round trip to the bot itself, so it is paced slower than the snapshots
export const LOBBY_POLL_INTERVAL_MS = 10_000;
// A plain Postgres read, so it can keep pace with the snapshots the bot page already renders
export const LIVE_TRADE_POLL_INTERVAL_MS = 5_000;
