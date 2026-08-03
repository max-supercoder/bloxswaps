import type { Bot, BotTrade, User } from "@bloxswaps/database";
import type { OperatorMessageType } from "../constants/lobby";
import type { LobbyPlayer } from "./lobby-player";

export type BotCommandName =
  | "restartBot"
  | "resetVipServer"
  | "getLobbyPlayerStatuses"
  | "clearLobby"
  | "clearBlocklist"
  | "clearAllBlocklists"
  | "cleanupBot"
  | "cleanupAllBots"
  | "getBotInventory"
  | "syncBotInventory"
  | "syncAllBotInventories"
  | "triggerItemDetailsSync"
  | "updateItemImages"
  | "getUserInventory"
  // Not registered on the gateway yet — see ARCHITECTURE.md
  | "restartEmulator"
  | "setDrain"
  | "blockUserImmediately"
  | "clearDelayedBlock"
  | "sendUserMessage"
  | "sendTradeRequest"
  | "declineTrade"
  | "staggeredRestart";

// An omitted botId means "whichever bot is available" — the gateway resolves it via getAvailableBot
export type BotCommand =
  | { name: "restartBot"; botId: Bot["id"] }
  | { name: "resetVipServer"; botId: Bot["id"] }
  | { name: "getLobbyPlayerStatuses"; botId?: Bot["id"] }
  | { name: "clearLobby"; botId?: Bot["id"] }
  | { name: "clearBlocklist"; botId?: Bot["id"]; unblockBanned?: boolean }
  | { name: "clearAllBlocklists"; unblockBanned?: boolean }
  | { name: "cleanupBot"; botId?: Bot["id"]; unblockBanned?: boolean }
  | { name: "cleanupAllBots" }
  | { name: "getBotInventory"; botId: Bot["id"] }
  | { name: "syncBotInventory"; botId: Bot["id"] }
  | { name: "syncAllBotInventories" }
  | { name: "triggerItemDetailsSync"; botId?: Bot["id"] }
  | { name: "updateItemImages" }
  | { name: "getUserInventory"; userId: User["robloxUserId"] }
  | { name: "restartEmulator"; botId: Bot["id"] }
  | { name: "setDrain"; botId: Bot["id"]; drain: boolean }
  | {
      name: "blockUserImmediately";
      botId: Bot["id"];
      userId: LobbyPlayer["userId"];
    }
  | {
      name: "clearDelayedBlock";
      botId: Bot["id"];
      userId: LobbyPlayer["userId"];
    }
  | {
      name: "sendUserMessage";
      botId: Bot["id"];
      playerName: User["robloxUsername"];
      messageType: OperatorMessageType;
      // Fills the trailing %s on templates that carry one, e.g. MISSING_ITEMS
      extraData?: string;
    }
  | {
      name: "sendTradeRequest";
      botId: Bot["id"];
      playerName: User["robloxUsername"];
    }
  | {
      name: "declineTrade";
      botId: Bot["id"];
      targetUserId?: LobbyPlayer["userId"];
    }
  | { name: "staggeredRestart"; botIds: Bot["id"][] };

// Verbatim BotResponse — the client throws on `success: false`, so readers below never see one
export interface BotCommandAck {
  success: boolean;
  message: string;
}

export interface LobbyTrade {
  botTradeId: BotTrade["id"];
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  startedAt: number;
  elapsedSeconds: number;
}

export interface LobbyPlayersAck extends BotCommandAck {
  botId: Bot["id"];
  totalPlayers: number;
  idlePlayers: number;
  delayedBlocks: number;
  players: LobbyPlayer[];
  currentTrade: LobbyTrade | null;
}
