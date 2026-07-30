import { MESSAGE_TYPES } from "@bloxswaps/common";
import type { BotStatus } from "../types/bot-status";
import type { LobbyPlayer, LobbyPlayerState } from "../types/lobby-player";

// Which lobby is on screen rides in the URL, so an operator can paste a link to one bot's server
export const LOBBY_BOT_PARAM = "bot";

// Only `tradingNow` may be worded as a live trade — `hasTrade` just means a Trade row is IN_PROGRESS
export const LOBBY_PLAYER_STATE_LABELS: Record<LobbyPlayerState, string> = {
  ourBot: "Our own bot — never blocked",
  tradeOnAnotherBot: "Open trade — its leg is on a different bot",
  tradeOnThisBot: "Open trade — leg allocated on this bot",
  tradingNow: "Trading with this bot right now",
  inventoryRequest: "Inventory request under 2m old",
  blockSending: "Block sending now",
  blockDelayed: "Delayed block — 15s warning sent",
  blocked: "Blocked",
  idle: "Idle — eligible for a block",
};

// Lobby states have no marker shape of their own, so each borrows the BotStatus that reads the same
export const LOBBY_PLAYER_STATE_MARKER: Record<LobbyPlayerState, BotStatus> = {
  ourBot: "drain",
  tradeOnAnotherBot: "drift",
  // Ring vs filled dot, so a queued leg and an active swap read apart at a glance
  tradeOnThisBot: "idle",
  tradingNow: "live",
  inventoryRequest: "live",
  blockSending: "captcha",
  blockDelayed: "captcha",
  blocked: "down",
  idle: "idle",
};

// The six templates an operator may send by hand — an object because the command route nativeEnums it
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

// What the Roblox id cell copies — botops has no user screen to link to
export const robloxProfileUrl = (userId: LobbyPlayer["userId"]) =>
  `https://www.roblox.com/users/${userId}/profile`;
