import type { LobbyPlayersAck } from "@botops/src/types/bot-command";
import type {
  LobbyPlayer,
  LobbyPlayerState,
} from "@botops/src/types/lobby-player";

// Guard order is the bot's own: our accounts first, then trades, then the block pipeline — so a
// player mid-trade never reads as "eligible for a block" just because no block is queued for them.
//
// `player.hasTrade` is NOT "this player is trading right now". The bot service sets it from
// `getUserTrade`, a lookup for any Trade of theirs still IN_PROGRESS — an order they opened on the
// site that has not completed or been cancelled, which can sit that way for the whole
// TRADE_VALIDITY_TIMEOUT_MS window and spans every leg of that trade. Half a lobby can carry the
// flag at once, and a bot can only swap with one player at a time, so it can never mean "in trade".
//
// `currentTrade` is the real thing: the gateway builds it from GameSessionManager's in-memory
// session for this bot, so it names the player actually being swapped with right now. Note this is
// NOT the same as BotState.trade, which is a bot_trade row in IN_PROGRESS and carries the same
// staleness as hasTrade — allocated is not the same as happening.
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
