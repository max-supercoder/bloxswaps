import type { User } from "@bloxswaps/database";

// Mirrors LobbyPlayerStatus in apps/bot's bot-socketio.handler.ts — the field names and flags are
// that handler's wire shape, so they win over any naming we would otherwise pick.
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
  // Has an open site trade with a leg allocated here. NOT the same as mid-swap: the underlying
  // flag only means a Trade row is still IN_PROGRESS.
  | "tradeOnThisBot"
  // The bot's own trade snapshot names this player as its counterparty — the only true "in trade"
  | "tradingNow"
  | "inventoryRequest"
  | "blockSending"
  | "blockDelayed"
  | "blocked"
  | "idle";
