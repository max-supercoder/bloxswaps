import { type Bot, BotTradeStatus, type User } from "@bloxswaps/database";
import { PrismaService } from "@bloxswaps/nest";
import { Injectable, Logger } from "@nestjs/common";
import { BotService } from "../../bot/bot.service";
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

interface BotResponse {
  success: boolean;
  message: string;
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
  botTradeId: number;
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
}
