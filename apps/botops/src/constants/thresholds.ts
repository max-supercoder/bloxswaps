import { MAX_TRADE_TIMEOUT, WS_HEARTBEAT_INTERVAL } from "@bloxswaps/common";

// Presentation policy only — the bot enforces none of these, hence derived, not literal

// One missed ping
export const HEARTBEAT_WARNING_SECONDS = WS_HEARTBEAT_INTERVAL / 1000;
// Two missed pings, one short of the cull
export const HEARTBEAT_DANGER_SECONDS = (WS_HEARTBEAT_INTERVAL / 1000) * 2;

// Half the hard cap — calculateTradeTimeout's base is 30-40s plus per-item time
export const TRADE_ELAPSED_WARNING_SECONDS = MAX_TRADE_TIMEOUT / 2;
// Within 20s of the cap — the leg is about to cancel as BOT_TIMEOUT
export const TRADE_ELAPSED_DANGER_SECONDS = MAX_TRADE_TIMEOUT - 20;
