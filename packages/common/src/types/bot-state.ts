import type { BotTrade, User } from "@bloxswaps/database";

// The runtime half of a bot's read model — the redis hash `bot:state:<botId>`, each field JSON-encoded.
// Every timestamp is epoch ms; `| null` means NOT MEASURED — never zero, never false.

export interface BotWsState {
  open: boolean;
  lastPongAt: number | null;
  missedPongs: number | null;
}

export interface BotSessionState {
  inGame: boolean;
  // Null where the producer knows the bot is in a game but not which one — undetectable, not drift
  inOwnServer: boolean | null;
  lastActivity: number;
}

export interface BotLobbyState {
  // The bot counts itself, so an occupied lobby is always >= 1 and 0 is not a reachable reading
  count: number;
  reconciledAt: number;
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
  // Not the parent Trade.createdAt — legs run in executionOrder, so a later leg reads as minutes old
  startedAt: number | null;
}

// Roblox calls left in each per-account, per-60s bucket
export interface BotBudgets {
  block: number;
  unblock: number;
  // Nothing counts unfriend calls — ROBLOX_UNFRIEND_RATE_LIMIT is a batch size, not a budget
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
  emulator: BotEmulatorState | null;
  recovery: BotRecoveryState | null;
  // Null means no leg is IN_PROGRESS for this bot
  trade: BotTradeSnapshot | null;
  // Counted in-process and always readable, unlike the fields a dead subsystem leaves null
  budgets: BotBudgets;
  lists: BotLists | null;
  // Finishing its current leg and taking no new ones
  drain: boolean | null;
  captcha: boolean | null;
  inventorySyncedAt: number | null;
}
