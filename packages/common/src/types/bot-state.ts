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
  // The server instance the lua reported. Null until it says, so an older bot reads as unreported
  // rather than as a mismatch.
  jobId: string | null;
  lastActivity: number;
}

export interface BotLobbyState {
  // The bot counts itself, so an occupied lobby is always >= 1 and 0 is not a reachable reading
  count: number;
  reconciledAt: number;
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

export interface BotLists {
  blocklist: number;
  friends: number;
}

export interface BotStateSnapshot {
  ws: BotWsState;
  session: BotSessionState | null;
  // Null means the lobby is GONE, which is not a count of 0 — see BotLobbyState.count
  lobby: BotLobbyState | null;
  recovery: BotRecoveryState | null;
  // Null means no leg is IN_PROGRESS for this bot
  trade: BotTradeSnapshot | null;
  lists: BotLists | null;
  inventorySyncedAt: number | null;
}
