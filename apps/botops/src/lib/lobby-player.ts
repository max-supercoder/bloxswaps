import type { LobbyPlayersAck } from "@botops/src/types/bot-command";
import type {
  LobbyPlayer,
  LobbyPlayerState,
} from "@botops/src/types/lobby-player";

// `hasTrade` means "has an IN_PROGRESS order", not "trading now" — half a lobby can carry it at once
export function deriveLobbyPlayerState(
  player: LobbyPlayer,
  currentTrade: LobbyPlayersAck["currentTrade"],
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
  if (player.isBlocked) return "blocked";
  return "idle";
}
