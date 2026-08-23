import type { BotStatus } from "../types/bot-status";
import type { LobbyPlayer, LobbyPlayerState } from "../types/lobby-player";

export const LOBBY_PLAYER_STATE_LABELS: Record<LobbyPlayerState, string> = {
  ourBot: "Our own bot — never blocked",
  tradeOnAnotherBot: "Open trade — its leg is on a different bot",
  tradeOnThisBot: "Open trade — leg allocated on this bot",
  tradingNow: "Trading with this bot right now",
  inventoryRequest: "Inventory request under 2m old",
  blockSending: "Block sending now",
  blockDelayed: "Delayed block — 15s warning sent",
  blocked: "Blocked",
  blockUnknown: "Blocklist unreadable — block state unknown",
  idle: "Idle — eligible for a block",
};

// Borrowed BotStatus shapes — a lobby state has no marker of its own
export const LOBBY_PLAYER_STATE_MARKER: Record<LobbyPlayerState, BotStatus> = {
  ourBot: "idle",
  tradeOnAnotherBot: "drift",
  tradeOnThisBot: "idle",
  tradingNow: "live",
  inventoryRequest: "live",
  blockSending: "drift",
  blockDelayed: "drift",
  blocked: "down",
  blockUnknown: "unknown",
  idle: "idle",
};

export const robloxProfileUrl = (userId: LobbyPlayer["userId"]) =>
  `https://www.roblox.com/users/${userId}/profile`;
