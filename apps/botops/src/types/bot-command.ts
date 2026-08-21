import type { Bot, BotTrade, User } from "@bloxswaps/database";
import type { OperatorMessageType } from "../constants/lobby";
import type {
  EmulatorInstance,
  ProvisionIdentity,
  ProvisionJob,
  ProvisionRequest,
} from "./emulator";
import type { LobbyPlayer } from "./lobby-player";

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
  | { name: "clearBotInventory"; botId: Bot["id"] }
  | { name: "syncAllBotInventories" }
  | { name: "triggerItemDetailsSync"; botId?: Bot["id"] }
  | { name: "updateItemImages" }
  | { name: "getUserInventory"; userId: User["robloxUserId"] }
  | { name: "restartEmulator"; botId: Bot["id"] }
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
  | { name: "staggeredRestart"; botIds: Bot["id"][] }
  // Emulator work is addressed by host ip: the emulator being provisioned has no bot row yet
  | { name: "getEmulatorInventory"; ip: Bot["ip"] }
  | { name: "getHostMetrics"; ip: Bot["ip"] }
  | {
      name: "provisionEmulator";
      ip: Bot["ip"];
      names: EmulatorInstance["name"][];
      // One per name and in the same order — the host cuts names[i] for identities[i]
      identities: ProvisionIdentity[];
      template?: ProvisionRequest["template"];
    }
  | { name: "getProvisionStatus"; ip: Bot["ip"]; jobId: ProvisionJob["jobId"] }
  | {
      name: "renameEmulator";
      ip: Bot["ip"];
      index: EmulatorInstance["index"];
      // The gateway takes this as `name`, which is already this union's discriminant — see
      // wirePayload in server/bot-gateway.ts, the one place a command is turned into a payload
      emulatorName: EmulatorInstance["name"];
    }
  | {
      name: "deleteEmulator";
      ip: Bot["ip"];
      index: EmulatorInstance["index"];
      // The name the instance carries now, not a new one — the host refuses the delete unless the
      // instance at that index still answers to it
      emulatorName: EmulatorInstance["name"];
    }
  | {
      name: "probeEmulatorAdb";
      ip: Bot["ip"];
      adbPort: NonNullable<Bot["adbPort"]>;
    };

export type BotCommandName = BotCommand["name"];

// Verbatim BotResponse — the client throws on `success: false`, so readers below never see one
export interface BotCommandAck {
  success: boolean;
  message: string;
  // The emulator handlers answer with a payload; every other command answers with the message alone
  data?: unknown;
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
