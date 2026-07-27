import { MAX_TRADE_TIMEOUT, WS_HEARTBEAT_INTERVAL } from "@bloxswaps/common";

// Everything the bot service itself enforces now lives in @bloxswaps/common — import it from there.
// What is left here is botops' own presentation policy: when a reading turns amber or red on screen.
// The bot has no constant for any of these, so they are derived from the shared ones rather than
// written as literals and they retune with the fleet.

// One missed ping
export const HEARTBEAT_WARNING_SECONDS = WS_HEARTBEAT_INTERVAL / 1000;
// Two missed pings, one short of the cull
export const HEARTBEAT_DANGER_SECONDS = (WS_HEARTBEAT_INTERVAL / 1000) * 2;

// Half the hard cap — calculateTradeTimeout's base is 30-40s plus per-item time
export const TRADE_ELAPSED_WARNING_SECONDS = MAX_TRADE_TIMEOUT / 2;
// Within 20s of the cap — the leg is about to cancel as BOT_TIMEOUT
export const TRADE_ELAPSED_DANGER_SECONDS = MAX_TRADE_TIMEOUT - 20;
