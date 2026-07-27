import { MESSAGE_TYPES } from "@bloxswaps/common";
import type { BotStatus } from "../types/bot-status";
import type { LobbyPlayer, LobbyPlayerState } from "../types/lobby-player";

// Which lobby is on screen rides in the URL, so an operator can paste a link to one bot's server
export const LOBBY_BOT_PARAM = "bot";

// The sentence a lobby row shows for its state, from the design — except the two trade rows.
// The design labelled `hasTrade` "In trade with this bot", but that flag only means the player has a
// site trade still in IN_PROGRESS, which survives the whole TRADE_VALIDITY_TIMEOUT_MS window and
// spans every leg of that trade. Calling it "in trade" told an operator someone was mid-swap when
// they may simply be standing in the lobby with an unfinished order. Only `tradingNow` is the real
// thing.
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

// A lobby state has no marker shape of its own, so each one borrows the BotStatus shape that reads
// the same way: our bots are parked, a trade elsewhere is drift, a queued block is a warning.
export const LOBBY_PLAYER_STATE_MARKER: Record<LobbyPlayerState, BotStatus> = {
  ourBot: "drain",
  tradeOnAnotherBot: "drift",
  // A queued leg gets the ring and an active swap gets the filled dot, so the two read apart at a
  // glance and not only in the sentence beside them
  tradeOnThisBot: "idle",
  tradingNow: "live",
  inventoryRequest: "live",
  blockSending: "captcha",
  blockDelayed: "captcha",
  blocked: "down",
  idle: "idle",
};

// The templates an operator may send by hand. The bot has eleven; the other five are sent by the
// trade flow itself and never from a console click, so which six these are is botops' policy while
// the wording and the wire values stay in @bloxswaps/common. An object rather than a list because
// the command route nativeEnums it to accept exactly this subset.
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

// The order the canned-message buttons appear in — Object.keys() would widen the keys to string,
// and the buttons need the key to look the wording up in MESSAGE_TEMPLATES.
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
