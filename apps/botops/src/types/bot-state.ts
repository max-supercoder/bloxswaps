import type { Bot, BotTrade, User } from "@bloxswaps/database";
import type { HostState } from "./host-state";

// Redis has no Date type: every timestamp in this file arrives over the wire as epoch milliseconds.
//
// A `| null` below means NOTHING ON THE PLATFORM WRITES IT — not "zero", not "false". apps/bot keeps
// almost all of its live state in process RAM and publishes only bots:live, bots:registered,
// bots:load, bot:<id>:lobby and bot:<id>:inventory; the rest of this shape has no producer. Never
// default one of these: a fabricated "45s since last pong" or "0 of 3 block calls left" is a number
// an operator would act on.

export interface BotWsState {
  // bots:live membership, rewritten every 10s under a 90s TTL — open vs closed is genuinely known
  open: boolean;
  // The pong handler only resets missedPongs; it stamps no time, so heartbeat age has no source
  lastPongAt: number | null;
  // Lives on the in-memory BotWebSocket object in apps/bot and is never published
  missedPongs: number | null;
}

export interface BotSessionState {
  inGame: boolean;
  // Null until the read model publishes it. `bot:<id>:lobby` proves the bot is IN a game — apps/bot
  // only writes that key after getAllLobbyPlayers succeeds on a connected bot — but says nothing
  // about WHICH server, so drift is undetectable from Redis alone. Null must never read as drift:
  // it means "not measured", and every bot in the fleet is a lobbyOwner that joins its own server
  // by design, so drift is the exception we currently cannot see rather than the default.
  inOwnServer: boolean | null;
  lastActivity: number;
}

export interface BotLobbyState {
  // The bot counts itself, so an occupied lobby is always >= 1
  count: number;
  // Derived from the key's remaining TTL — the stored value carries no write timestamp
  reconciledAt: number;
}

export interface BotCookieState {
  // Row count on bot_cookie
  inRotation: number;
  // bot_cookie has no state column and the rotation drops a failed cookie without recording why.
  // Null here also means the two timestamps below are unknown, not "no expiry" / "never rejected".
  state: "ok" | "expiring" | "rejected" | null;
  // bot_cookie has no timestamp columns at all
  expiresAt: number | null;
  last401At: number | null;
}

export interface BotEmulatorState {
  adbOk: boolean;
  bootedAt: number | null;
}

export interface BotRecoveryState {
  attempt: number;
  reconnecting: boolean;
  lastAttemptAt: number;
}

export interface BotTradeSnapshot {
  botTradeId: BotTrade["id"];
  robloxUsername: User["robloxUsername"];
  // Nullable rather than the parent Trade.createdAt: bot_trade has no timestamp columns, and the
  // parent stamps when the whole trade was created. Legs run in executionOrder, so a second leg
  // would read as minutes elapsed and trip TRADE_ELAPSED_DANGER_SECONDS while perfectly healthy.
  startedAt: number | null;
}

// Roblox calls left in each per-account, per-60s bucket
export interface BotBudgets {
  block: number;
  unblock: number;
  unfriend: number;
}

export interface BotLists {
  blocklist: number;
  friends: number;
}

// The console's central read model: Postgres `bot` supplies identity, Redis supplies the little
// liveness the platform actually publishes, and every nullable field below has no producer at all.
export interface BotState {
  botId: Bot["id"];
  name: Bot["name"];
  enabled: Bot["enabled"];
  lobbyOwner: Bot["lobbyOwner"];
  host: HostState["label"];
  ip: Bot["ip"];
  adbPort: Bot["adbPort"];
  placeId: Bot["placeId"];
  linkCode: Bot["linkCode"];
  ws: BotWsState;
  // The presence poll and checkBotInLobby both compute this, alert on it, then discard the value
  session: BotSessionState | null;
  // Null means the bot:<id>:lobby key is absent, i.e. the lobby is GONE. That is not a count of 0 —
  // the bot counts itself, so 0 can only ever come from a key that is still alive.
  lobby: BotLobbyState | null;
  cookie: BotCookieState;
  // No adb health flag and no boot timestamp are recorded; only "a restart is in flight", in RAM
  emulator: BotEmulatorState | null;
  // BotService's reconnect maps are process-local and never published
  recovery: BotRecoveryState | null;
  // Null means no leg is IN_PROGRESS for this bot — that one IS knowable, from bot_trade
  trade: BotTradeSnapshot | null;
  // The block/unblock counters are process-local and no unfriend counter exists anywhere
  budgets: BotBudgets | null;
  // The blocklist size is only tracked locally and the friends list is fetched then discarded
  lists: BotLists | null;
  // apps/bot has no captcha concept whatsoever
  captcha: boolean | null;
  // Finishing its current leg and taking no new ones — no such concept exists in apps/bot yet
  drain: boolean | null;
  // The inventory sync task records no timestamp
  inventorySyncedAt: number | null;
}
