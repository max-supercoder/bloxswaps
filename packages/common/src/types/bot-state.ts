import type { BotTrade, User } from "@bloxswaps/database";

// The runtime half of a bot's read model: the redis hash `bot:state:<botId>`, each field
// JSON-encoded, written by apps/bot and read by apps/botops.
//
// Identity — name, enabled, lobbyOwner, ip, adbPort, placeId, linkCode — is deliberately NOT here.
// It lives on the `bot` row, which botops already reads; two sources that can disagree are worse
// than one round trip.
//
// Redis has no Date type, so every timestamp below is epoch milliseconds.
//
// `| null` means NOT MEASURED — never zero, never false. A fabricated "45s since last pong" or
// "0 of 3 block calls left" is a number an operator would act on, so a field the producer cannot
// source is published as null and the console renders it as "not reported".

export interface BotWsState {
  open: boolean;
  lastPongAt: number | null;
  missedPongs: number | null;
}

export interface BotSessionState {
  inGame: boolean;
  // Whether the bot is in the server it owns rather than one it was pulled into. Null where the
  // producer knows the bot is in a game but not which one — that is "undetectable", not "drift".
  inOwnServer: boolean | null;
  lastActivity: number;
}

export interface BotLobbyState {
  // The bot counts itself, so an occupied lobby is always >= 1 and 0 is not a reachable reading
  count: number;
  reconciledAt: number;
}

export interface BotCookieState {
  // Cookies currently in the bot's rotation
  inRotation: number;
  state: "ok" | "expiring" | "rejected" | null;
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
  // Nullable rather than the parent Trade.createdAt: legs run in executionOrder, so a second leg
  // would read as minutes elapsed and trip the console's elapsed-trade threshold while healthy.
  startedAt: number | null;
}

// Roblox calls left in each per-account, per-60s bucket
export interface BotBudgets {
  block: number;
  unblock: number;
  // Nullable alone: the block and unblock queues keep a per-bot counter, but nothing counts unfriend
  // calls — ROBLOX_UNFRIEND_RATE_LIMIT is only a batch size passed to runInBatches. Without this the
  // producer has to null the whole object and throw away two budgets it can actually source.
  unfriend: number | null;
}

export interface BotLists {
  blocklist: number;
  friends: number;
}

export interface BotStateSnapshot {
  ws: BotWsState;
  session: BotSessionState | null;
  // Null means the lobby is GONE, which is not a count of 0 — see BotLobbyState.count
  lobby: BotLobbyState | null;
  cookie: BotCookieState;
  emulator: BotEmulatorState | null;
  recovery: BotRecoveryState | null;
  // Null means no leg is IN_PROGRESS for this bot
  trade: BotTradeSnapshot | null;
  budgets: BotBudgets | null;
  lists: BotLists | null;
  // Finishing its current leg and taking no new ones
  drain: boolean | null;
  captcha: boolean | null;
  inventorySyncedAt: number | null;
}
