import type { LobbyPlayersAck } from "@botops/src/types/bot-command";
import type {
  LobbyPlayer,
  LobbyPlayerState,
} from "@botops/src/types/lobby-player";

// `hasTrade` means "has an IN_PROGRESS order", not "trading now" — half a lobby can carry it at once
export function deriveLobbyPlayerState(
  player: LobbyPlayer,
  currentTrade: LobbyPlayersAck["currentTrade"],
  // Roblox's own blocklist. The bot service's `isBlocked` is an in-memory set cleared on every
  // restart that only holds blocks it made itself, so it cannot answer this.
  blockedUserIds?: ReadonlySet<LobbyPlayer["userId"]>,
): LobbyPlayerState {
  if (player.isBot) return "ourBot";
  if (currentTrade && currentTrade.robloxUsername === player.username) {
    return "tradingNow";
  }
  if (player.hasTrade && player.isWrongLobby) return "tradeOnAnotherBot";
  if (player.hasTrade) return "tradeOnThisBot";
  if (player.hasRecentInventoryRequest) return "inventoryRequest";
  if (player.hasPendingBlock) return "blockSending";
  if (player.hasDelayedBlock) return "blockDelayed";
  // Undefined means Roblox could not be read. Falling through to "idle" would claim this player
  // is not blocked, which is a wrong answer rather than a missing one.
  if (blockedUserIds === undefined) return "blockUnknown";
  if (blockedUserIds.has(player.userId)) return "blocked";
  return "idle";
}
