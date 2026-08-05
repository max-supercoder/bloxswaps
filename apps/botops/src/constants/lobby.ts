import { MESSAGE_TYPES } from "@bloxswaps/common";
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

// An object, not a subset type — the command route nativeEnums it
export const OPERATOR_MESSAGE_TYPES = {
  TRADE_REQUEST: MESSAGE_TYPES.TRADE_REQUEST,
  BOT_BUSY: MESSAGE_TYPES.BOT_BUSY,
  INVENTORY_COMPLETE: MESSAGE_TYPES.INVENTORY_COMPLETE,
  MISSING_ITEMS: MESSAGE_TYPES.MISSING_ITEMS,
  LEVEL_REQUIREMENT: MESSAGE_TYPES.LEVEL_REQUIREMENT,
  THANK_YOU: MESSAGE_TYPES.THANK_YOU,
} as const;

export type OperatorMessageKey = keyof typeof OPERATOR_MESSAGE_TYPES;
export type OperatorMessageType =
  (typeof OPERATOR_MESSAGE_TYPES)[OperatorMessageKey];

// Not Object.keys() — that widens the keys to string, and the buttons key into MESSAGE_TEMPLATES
export const MESSAGE_TEMPLATE_ORDER = [
  "TRADE_REQUEST",
  "BOT_BUSY",
  "INVENTORY_COMPLETE",
  "MISSING_ITEMS",
  "LEVEL_REQUIREMENT",
  "THANK_YOU",
] as const satisfies readonly OperatorMessageKey[];

export const robloxProfileUrl = (userId: LobbyPlayer["userId"]) =>
  `https://www.roblox.com/users/${userId}/profile`;
