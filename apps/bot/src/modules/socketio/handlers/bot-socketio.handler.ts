import type { MessageType } from "@bloxswaps/common";
import {
  type Bot,
  type BotTrade,
  BotTradeStatus,
  type User,
} from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import type {
  EmulatorInstance,
  EmulatorInventory,
  HostMetrics,
  ProvisionIdentity,
  ProvisionJob,
  ProvisionStatus,
} from "../../../schemas/bot/emulator.schema";
import { BotService } from "../../bot/bot.service";
import {
  type EmulatorAdbProbe,
  EmulatorService,
} from "../../bot/emulator.service";
import { HandoverService } from "../../handover/handover.service";
import { InventoryService } from "../../inventory/inventory.service";
import { RobloxBlockQueueService } from "../../roblox/roblox-block-queue.service";
import { SocialService } from "../../social/social.service";
import { TradeService } from "../../trade/trade.service";
import { UserService } from "../../user/user.service";
import { GameSessionManagerService } from "../../websocket/game-session-manager.service";
import { WebSocketManagerService } from "../../websocket/websocket-manager.service";

interface BotIdData {
  botId?: Bot["id"];
  unblockBanned?: boolean;
}

// userId stays numeric here — the lobby roster and RobloxBlockQueueService both key on that form
interface LobbyUserData {
  botId?: Bot["id"];
  userId?: number;
}

interface SendUserMessageData {
  botId?: Bot["id"];
  playerName?: User["robloxUsername"];
  messageType?: MessageType;
  extraData?: string;
}

interface SendTradeRequestData {
  botId?: Bot["id"];
  playerName?: User["robloxUsername"];
}

interface DeclineTradeData {
  botId?: Bot["id"];
  targetUserId?: number;
}

interface StaggeredRestartData {
  botIds?: Bot["id"][];
}

interface StartHandoverData {
  fromBotId?: Bot["id"];
  toBotId?: Bot["id"];
}

interface EmulatorHostData {
  ip?: Bot["ip"];
}

// One identity per name, in the same order: the account that will live on that clone
interface ProvisionEmulatorData extends EmulatorHostData {
  names?: EmulatorInstance["name"][];
  identities?: ProvisionIdentity[];
  template?: EmulatorInstance["index"];
}

// One instance and the name it carries: the new one for a rename, the operator's confirmation of
// the current one for a delete.
interface EmulatorInstanceData extends EmulatorHostData {
  index?: EmulatorInstance["index"];
  name?: EmulatorInstance["name"];
}

interface ProvisionStatusData extends EmulatorHostData {
  jobId?: ProvisionStatus["jobId"];
}

interface ProbeEmulatorAdbData extends EmulatorHostData {
  adbPort?: NonNullable<Bot["adbPort"]>;
}

interface BotResponse {
  success: boolean;
  message: string;
}

// The emulator handlers answer with the host's payload on success and its own sentence on failure,
// so the console never has to invent a reason for a false.
interface EmulatorResponse<TData> {
  success: boolean;
  data?: TData;
  message?: string;
}

interface LobbyPlayerStatus {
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
  isWrongLobby: boolean;
}

interface CurrentTradeStatus {
  botTradeId: BotTrade["id"];
  robloxUserId: User["robloxUserId"];
  robloxUsername: User["robloxUsername"];
  startedAt?: number;
  elapsedSeconds?: number;
}

interface LobbyPlayersResponse extends BotResponse {
  botId?: Bot["id"];
  totalPlayers?: number;
  idlePlayers?: number;
  delayedBlocks?: number;
  players?: LobbyPlayerStatus[];
  currentTrade?: CurrentTradeStatus;
}

interface ClearLobbyResponse extends BotResponse {
  botId?: Bot["id"];
  totalPlayers?: number;
  attemptedImmediateBlocks?: number;
  skippedBots?: number;
  skippedTradeOrRequest?: number;
}

/**
 * Socket.IO Bot Management Handlers for Admin Panel
 * Handles bot lifecycle operations from the admin interface
 */
@Injectable()
export class BotSocketIoHandler {
  private readonly logger = new Logger(BotSocketIoHandler.name);

  constructor(
    private readonly botService: BotService,
    private readonly emulatorService: EmulatorService,
    private readonly handoverService: HandoverService,
    private readonly tradeService: TradeService,
    private readonly inventoryService: InventoryService,
    private readonly gameSessionManager: GameSessionManagerService,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
    private readonly socialService: SocialService,
    private readonly wsManager: WebSocketManagerService,
    private readonly prisma: PrismaService,
    private readonly userService: UserService,
  ) {}

  private async resolveTargetBotId(
    data: BotIdData | undefined,
  ): Promise<Bot["id"]> {
    if (data?.botId) return data.botId;

    const availableBot = await this.wsManager.getAvailableBot();
    if (!availableBot) throw new Error("No connected bot available");

    return availableBot.botId;
  }

  private async resolvePlayerLobbyState(
    // userId stays numeric — it is the roblox id as the lobby roster reports it, and
    // RobloxBlockQueueService keys on the numeric form throughout.
    player: { userId: number; username: User["robloxUsername"] },
    botId: Bot["id"],
  ) {
    const robloxUserId = player.userId.toString();
    const user = await this.userService.getUser(robloxUserId);

    // Absence spelled the same way as base.handler getPlayerTradeStatus, so an edit to one
    // is obviously the same edit to the other.
    const [userTrade, recentRequestId, bot] = await Promise.all([
      user ? this.tradeService.getUserTrade(user.id) : null,
      user ? this.inventoryService.recentInventoryRequest(user.id) : undefined,
      this.prisma.bot.findUnique({ where: { id: robloxUserId } }),
    ]);

    return {
      userTrade,
      hasRecentInventoryRequest: Boolean(recentRequestId),
      isBot: Boolean(bot),
      hasDelayedBlock: this.robloxBlockQueueService.hasDelayedBlock(
        player.userId,
        botId,
      ),
      hasPendingBlock: this.robloxBlockQueueService.hasPendingBlock(
        player.userId,
        botId,
      ),
      isBlocked: this.robloxBlockQueueService.isUserBlocked(
        player.userId,
        botId,
      ),
    };
  }

  // Fire-and-forget by design: begin() validates the pair and opens the BotHandover row, then the
  // run itself takes minutes. Everything after this point is recorded on that row.
  startHandover = async (
    data: StartHandoverData,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.fromBotId || !data?.toBotId) {
        if (callback)
          callback({
            success: false,
            message: "fromBotId and toBotId are required",
          });
        return;
      }

      const handoverId = await this.handoverService.begin(
        data.fromBotId,
        data.toBotId,
      );

      if (callback)
        callback({ success: true, message: `Handover ${handoverId} started` });
    } catch (error) {
      this.logger.error(
        `Error starting handover ${data?.fromBotId} -> ${data?.toBotId}:`,
        error,
      );
      if (callback) {
        callback({
          success: false,
          message: `Error starting handover: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  restartBot = async (
    data: BotIdData,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) {
        if (callback)
          callback({ success: false, message: "botId is required" });
        return;
      }

      this.logger.log(`Restart bot request received for bot: ${data.botId}`);
      await this.botService.restartBot(data.botId);

      if (callback)
        callback({
          success: true,
          message: `Bot ${data.botId} restarted successfully`,
        });
    } catch (error) {
      this.logger.error(`Error restarting bot ${data?.botId}:`, error);
      if (callback) {
        callback({
          success: false,
          message: `Error restarting bot: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  resetVipServer = async (
    data: BotIdData,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) {
        if (callback)
          callback({ success: false, message: "botId is required" });
        return;
      }

      this.logger.log(`VIP server reset requested for bot: ${data.botId}`);
      const { joinCode } = await this.botService.resetVipServer(data.botId);

      if (callback) callback({ success: true, message: joinCode });
    } catch (error) {
      this.logger.error(
        `Error resetting VIP server for bot ${data?.botId}:`,
        error,
      );
      if (callback) {
        callback({
          success: false,
          message: `Error resetting VIP server: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  getLobbyPlayerStatuses = async (
    data: BotIdData | undefined,
    callback: (data: LobbyPlayersResponse) => void,
  ): Promise<void> => {
    try {
      const botId = await this.resolveTargetBotId(data);

      this.logger.log(`Lobby status request received for bot: ${botId}`);
      const lobbyPlayers =
        await this.gameSessionManager.getAllLobbyPlayers(botId);

      const players = await Promise.all(
        lobbyPlayers.map(async (player): Promise<LobbyPlayerStatus> => {
          const {
            userTrade,
            hasRecentInventoryRequest,
            isBot,
            hasDelayedBlock,
            hasPendingBlock,
            isBlocked,
          } = await this.resolvePlayerLobbyState(player, botId);

          const hasTrade = Boolean(userTrade);
          const isWrongLobby =
            !!userTrade &&
            !userTrade.botTrades.some(
              (bt) =>
                bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
            );
          const isIdle =
            !isBot &&
            !hasTrade &&
            !hasRecentInventoryRequest &&
            !hasDelayedBlock &&
            !hasPendingBlock &&
            !isBlocked;

          return {
            userId: player.userId,
            username: player.username,
            displayName: player.displayName,
            isBot,
            hasTrade,
            hasRecentInventoryRequest,
            hasDelayedBlock,
            hasPendingBlock,
            isBlocked,
            isIdle,
            isWrongLobby,
          };
        }),
      );

      const idlePlayers = players.filter((player) => player.isIdle).length;
      const delayedBlocks = players.filter(
        (player) => player.hasDelayedBlock,
      ).length;

      const tradeState =
        this.gameSessionManager.getBotState(botId)?.currentTrade;
      const currentTrade: CurrentTradeStatus | undefined = tradeState
        ? {
            botTradeId: tradeState.tradeId,
            robloxUserId: tradeState.robloxUserId,
            robloxUsername: tradeState.robloxUsername,
            startedAt: tradeState.startedAt,
            elapsedSeconds: tradeState.startedAt
              ? Math.floor((Date.now() - tradeState.startedAt) / 1000)
              : undefined,
          }
        : undefined;

      if (callback) {
        callback({
          success: true,
          message: `Lobby status fetched for bot ${botId}`,
          botId,
          players,
          totalPlayers: players.length,
          idlePlayers,
          delayedBlocks,
          currentTrade,
        });
      }
    } catch (error) {
      this.logger.error(
        `Error getting lobby status for bot ${data?.botId}:`,
        error,
      );
      if (callback) {
        callback({
          success: false,
          message: `Error getting lobby status: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  clearLobby = async (
    data: BotIdData | undefined,
    callback: (data: ClearLobbyResponse) => void,
  ): Promise<void> => {
    try {
      const botId = await this.resolveTargetBotId(data);
      this.logger.log(`Manual lobby clear requested for bot: ${botId}`);

      const lobbyPlayers =
        await this.gameSessionManager.getAllLobbyPlayers(botId);

      let attemptedImmediateBlocks = 0;
      let skippedBots = 0;
      let skippedTradeOrRequest = 0;

      for (const player of lobbyPlayers) {
        const { userTrade, hasRecentInventoryRequest, isBot } =
          await this.resolvePlayerLobbyState(player, botId);

        if (isBot) {
          skippedBots += 1;
          continue;
        }

        if (userTrade || hasRecentInventoryRequest) {
          skippedTradeOrRequest += 1;
          continue;
        }

        this.robloxBlockQueueService.clearDelayedBlock(player.userId, botId);
        await this.robloxBlockQueueService.blockUserImmediately(
          player.userId,
          botId,
        );
        attemptedImmediateBlocks += 1;
      }

      if (callback) {
        callback({
          success: true,
          message: `Lobby clear completed for bot ${botId}`,
          botId,
          totalPlayers: lobbyPlayers.length,
          attemptedImmediateBlocks,
          skippedBots,
          skippedTradeOrRequest,
        });
      }
    } catch (error) {
      this.logger.error(`Error clearing lobby for bot ${data?.botId}:`, error);
      if (callback) {
        callback({
          success: false,
          message: `Error clearing lobby: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
      }
    }
  };

  clearBlocklist = async (
    data: BotIdData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      this.logger.log(
        `Clear blocklist request received for bot: ${data.botId}`,
      );

      if (callback)
        callback({
          success: true,
          message: `Blocklist clear started for bot ${data.botId}`,
        });
      this.socialService
        .clearBlocklist(data.botId, { unblockBanned: data.unblockBanned })
        .catch((error) => {
          this.logger.error(
            `Error clearing blocklist for bot ${data.botId}:`,
            error,
          );
        });
    } catch (error) {
      this.logger.error(
        `Error clearing blocklist for bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error clearing blocklist: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  clearAllBlocklists = async (
    data: { unblockBanned?: boolean } | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      const lobbyOwners = await this.socialService.getLobbyOwners();
      const botIds = lobbyOwners.map((owner) => owner.id);
      this.logger.log(
        `Clear all blocklists request received for ${botIds.length} bots`,
      );

      if (callback)
        callback({
          success: true,
          message: `Blocklist clear started for ${botIds.length} bots`,
        });
      for (const botId of botIds) {
        this.socialService
          .clearBlocklist(botId, { unblockBanned: data?.unblockBanned })
          .catch((error) => {
            this.logger.error(
              `Error clearing blocklist for bot ${botId}:`,
              error,
            );
          });
      }
    } catch (error) {
      this.logger.error(`Error clearing all blocklists:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error clearing blocklists: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  /**
   * Unconditional cleanup for one bot — unfriends everyone + unblocks everyone
   * (including banned users). Fire-and-forget; the long-running sweep is logged.
   */
  cleanupBot = async (
    data: BotIdData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      this.logger.log(`Cleanup request received for bot: ${data.botId}`);

      if (callback)
        callback({
          success: true,
          message: `Cleanup started for bot ${data.botId}`,
        });
      this.socialService.cleanupBot(data.botId).catch((error) => {
        this.logger.error(`Error cleaning up bot ${data.botId}:`, error);
      });
    } catch (error) {
      this.logger.error(`Error cleaning up bot ${data?.botId}:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error cleaning up bot: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  cleanupAllBots = async (
    _data: unknown,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      const lobbyOwners = await this.socialService.getLobbyOwners();
      const botIds = lobbyOwners.map((owner) => owner.id);
      this.logger.log(`Cleanup request received for ${botIds.length} bots`);

      if (callback)
        callback({
          success: true,
          message: `Cleanup started for ${botIds.length} bots`,
        });
      for (const botId of botIds) {
        this.socialService.cleanupBot(botId).catch((error) => {
          this.logger.error(`Error cleaning up bot ${botId}:`, error);
        });
      }
    } catch (error) {
      this.logger.error(`Error cleaning up all bots:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error cleaning up bots: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  // A disabled bot never syncs again, so the snapshot it left in redis keeps counting as live stock
  clearBotInventory = async (
    data: BotIdData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");

      const bot = await this.prisma.bot.findUnique({
        where: { id: data.botId },
        select: { name: true, enabled: true },
      });
      if (!bot) throw new Error(`Bot ${data.botId} not found`);
      if (bot.enabled)
        throw new Error(
          `Bot ${bot.name} is enabled, so its inventory is still live stock — disable it first`,
        );

      this.logger.log(`Inventory clear requested for bot: ${data.botId}`);
      await this.inventoryService.syncBotInventory({
        id: data.botId,
        name: bot.name,
        items: [],
      });

      if (callback)
        callback({
          success: true,
          message: `Inventory cleared for bot ${data.botId}`,
        });
    } catch (error) {
      this.logger.error(
        `Error clearing inventory for bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error clearing inventory: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  private async runStaggeredRestart(botIds: Bot["id"][]): Promise<void> {
    for (const botId of botIds) {
      await this.botService.restartBot(botId).catch((error) => {
        this.logger.error(`Staggered restart failed for bot ${botId}:`, error);
      });
    }
    this.logger.log(`Staggered restart finished for ${botIds.length} bots`);
  }

  restartEmulator = async (
    data: BotIdData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      this.logger.log(`Emulator restart requested for bot: ${data.botId}`);

      await this.botService.restartEmulator(data.botId);

      if (callback)
        callback({
          success: true,
          message: `Emulator for bot ${data.botId} is back online`,
        });
    } catch (error) {
      this.logger.error(
        `Error restarting emulator for bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error restarting emulator: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  // Acks before restarting: the whole run outlives any caller timeout, and one bad bot must not
  // strand the rest. Serial, so the fleet never drops every socket at once.
  staggeredRestart = async (
    data: StaggeredRestartData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      const botIds = data?.botIds ?? [];
      if (botIds.length === 0) throw new Error("botIds is required");
      this.logger.log(`Staggered restart requested for ${botIds.length} bots`);

      if (callback)
        callback({
          success: true,
          message: `Restarting ${botIds.length} bots one at a time — watch the fleet for progress`,
        });

      this.runStaggeredRestart(botIds);
    } catch (error) {
      this.logger.error(`Error starting staggered restart:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error starting staggered restart: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  getHostMetrics = async (
    data: EmulatorHostData | undefined,
    callback: (data: EmulatorResponse<HostMetrics>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");

      const metrics = await this.emulatorService.getHostMetrics(data.ip);

      if (callback) callback({ success: true, data: metrics });
    } catch (error) {
      this.logger.error(`Error reading host metrics on ${data?.ip}:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error reading host metrics: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  getEmulatorInventory = async (
    data: EmulatorHostData | undefined,
    callback: (data: EmulatorResponse<EmulatorInventory>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");
      this.logger.log(`Emulator inventory requested for host ${data.ip}`);

      const inventory = await this.emulatorService.getInventory(data.ip);

      if (callback) callback({ success: true, data: inventory });
    } catch (error) {
      this.logger.error(
        `Error reading emulator inventory on ${data?.ip}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error reading emulator inventory: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  // Acks with the job id, not the outcome: cloning and booting a guest takes minutes, so the console
  // polls getProvisionStatus rather than holding the command open.
  provisionEmulator = async (
    data: ProvisionEmulatorData | undefined,
    callback: (data: EmulatorResponse<ProvisionJob>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");
      if (!data.names?.length) throw new Error("names is required");
      if (!data.identities?.length) throw new Error("identities is required");
      this.logger.log(
        `Emulator provisioning requested on ${data.ip} for ${data.names.join(", ")}`,
      );

      const job = await this.emulatorService.provision(
        data.ip,
        data.names,
        data.identities,
        data.template,
      );

      if (callback) callback({ success: true, data: job });
    } catch (error) {
      this.logger.error(`Error provisioning emulators on ${data?.ip}:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error provisioning emulators: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  getProvisionStatus = async (
    data: ProvisionStatusData | undefined,
    callback: (data: EmulatorResponse<ProvisionStatus>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");
      if (!data.jobId) throw new Error("jobId is required");

      const status = await this.emulatorService.getJobStatus(
        data.ip,
        data.jobId,
      );

      if (callback) callback({ success: true, data: status });
    } catch (error) {
      this.logger.error(
        `Error reading provision job ${data?.jobId} on ${data?.ip}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error reading provision job: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  renameEmulator = async (
    data: EmulatorInstanceData | undefined,
    callback: (data: EmulatorResponse<ProvisionJob>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");
      if (data.index === undefined) throw new Error("index is required");
      if (!data.name) throw new Error("name is required");
      this.logger.log(
        `Emulator ${data.index} on ${data.ip} requested to be renamed to ${data.name}`,
      );

      const job = await this.emulatorService.rename(
        data.ip,
        data.index,
        data.name,
      );

      if (callback) callback({ success: true, data: job });
    } catch (error) {
      this.logger.error(
        `Error renaming emulator ${data?.index} on ${data?.ip}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error renaming emulator: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  // Acks with a job id like the rest of the queue. The name is the operator's confirmation: the host
  // refuses unless the instance at that index still carries it.
  deleteEmulator = async (
    data: EmulatorInstanceData | undefined,
    callback: (data: EmulatorResponse<ProvisionJob>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");
      if (data.index === undefined) throw new Error("index is required");
      if (!data.name) throw new Error("name is required");
      this.logger.warn(
        `Emulator ${data.index} (${data.name}) on ${data.ip} requested to be deleted`,
      );

      const job = await this.emulatorService.delete(
        data.ip,
        data.index,
        data.name,
      );

      if (callback) callback({ success: true, data: job });
    } catch (error) {
      this.logger.error(
        `Error deleting emulator ${data?.index} on ${data?.ip}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error deleting emulator: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  probeEmulatorAdb = async (
    data: ProbeEmulatorAdbData | undefined,
    callback: (data: EmulatorResponse<EmulatorAdbProbe>) => void,
  ): Promise<void> => {
    try {
      if (!data?.ip) throw new Error("ip is required");
      if (data.adbPort === undefined) throw new Error("adbPort is required");

      const probe = await this.emulatorService.probeAdb(data.ip, data.adbPort);

      if (callback) callback({ success: true, data: probe });
    } catch (error) {
      this.logger.error(
        `Error probing adb on ${data?.ip}:${data?.adbPort}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error probing adb: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  blockUserImmediately = async (
    data: LobbyUserData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      if (data.userId === undefined) throw new Error("userId is required");
      this.logger.log(
        `Immediate block requested for user ${data.userId} on bot ${data.botId}`,
      );

      // Clearing first so a queued delayed block can't fire a second time after this one lands
      this.robloxBlockQueueService.clearDelayedBlock(data.userId, data.botId);
      await this.robloxBlockQueueService.blockUserImmediately(
        data.userId,
        data.botId,
      );

      if (callback)
        callback({
          success: true,
          message: `Blocked ${data.userId} on bot ${data.botId}`,
        });
    } catch (error) {
      this.logger.error(
        `Error blocking user ${data?.userId} on bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error blocking user: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  clearDelayedBlock = async (
    data: LobbyUserData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      if (data.userId === undefined) throw new Error("userId is required");
      this.logger.log(
        `Delayed block cleared for user ${data.userId} on bot ${data.botId}`,
      );

      this.robloxBlockQueueService.clearDelayedBlock(data.userId, data.botId);

      if (callback)
        callback({
          success: true,
          message: `Delayed block cleared for ${data.userId} on bot ${data.botId}`,
        });
    } catch (error) {
      this.logger.error(
        `Error clearing delayed block for user ${data?.userId} on bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error clearing delayed block: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  sendUserMessage = async (
    data: SendUserMessageData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      if (!data.playerName) throw new Error("playerName is required");
      if (!data.messageType) throw new Error("messageType is required");
      this.logger.log(
        `Operator message ${data.messageType} requested for ${data.playerName} on bot ${data.botId}`,
      );

      await this.gameSessionManager.sendUserMessage(
        data.botId,
        data.messageType,
        data.playerName,
        data.extraData,
      );

      if (callback)
        callback({
          success: true,
          message: `Sent ${data.messageType} to ${data.playerName}`,
        });
    } catch (error) {
      this.logger.error(
        `Error sending message to ${data?.playerName} on bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error sending message: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  sendTradeRequest = async (
    data: SendTradeRequestData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      if (!data.playerName) throw new Error("playerName is required");
      this.logger.log(
        `Trade request to ${data.playerName} requested on bot ${data.botId}`,
      );

      await this.gameSessionManager.sendTradeRequest(
        data.botId,
        data.playerName,
      );

      if (callback)
        callback({
          success: true,
          message: `Trade request sent to ${data.playerName}`,
        });
    } catch (error) {
      this.logger.error(
        `Error sending trade request to ${data?.playerName} on bot ${data?.botId}:`,
        error,
      );
      if (callback)
        callback({
          success: false,
          message: `Error sending trade request: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };

  // Closes the trade window in game only — the user keeps their trade and its allocated leg
  declineTrade = async (
    data: DeclineTradeData | undefined,
    callback: (data: BotResponse) => void,
  ): Promise<void> => {
    try {
      if (!data?.botId) throw new Error("botId is required");
      this.logger.log(
        `Trade decline requested on bot ${data.botId}${data.targetUserId ? ` for user ${data.targetUserId}` : ""}`,
      );

      const result = await this.gameSessionManager.declineTrade(
        data.botId,
        data.targetUserId?.toString(),
      );
      if (!result.success)
        throw new Error(result.error ?? "the bot reported no reason");

      if (callback)
        callback({
          success: true,
          message: `Trade window declined on bot ${data.botId}`,
        });
    } catch (error) {
      this.logger.error(`Error declining trade on bot ${data?.botId}:`, error);
      if (callback)
        callback({
          success: false,
          message: `Error declining trade: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
  };
}
