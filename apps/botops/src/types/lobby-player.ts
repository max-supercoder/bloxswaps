import type { User } from "@bloxswaps/database";

// Mirrors LobbyPlayerStatus in apps/bot's bot-socketio.handler.ts — its wire shape, its field names
export interface LobbyPlayer {
  // The in-game Roblox user id: the Lua reports a number, while User.robloxUserId is a String column
  userId: number;
  username: User["robloxUsername"];
  displayName: User["robloxDisplayName"];
  isBot: boolean;
  hasTrade: boolean;
  hasRecentInventoryRequest: boolean;
  hasDelayedBlock: boolean;
  hasPendingBlock: boolean;
  isBlocked: boolean;
  isIdle: boolean;
  // Has a trade, but no in-progress leg on the bot whose lobby they are sitting in
  isWrongLobby: boolean;
}

export type LobbyPlayerState =
  | "ourBot"
  // Has an open site trade whose leg sits on another bot — LobbyPlayer.isWrongLobby
  | "tradeOnAnotherBot"
  // A leg allocated here — NOT mid-swap; the flag only means the Trade row is still IN_PROGRESS
  | "tradeOnThisBot"
  // The bot's own trade snapshot names this player as its counterparty — the only true "in trade"
  | "tradingNow"
  | "inventoryRequest"
  | "blockSending"
  | "blockDelayed"
  | "blocked"
  | "blockUnknown"
  | "idle";
