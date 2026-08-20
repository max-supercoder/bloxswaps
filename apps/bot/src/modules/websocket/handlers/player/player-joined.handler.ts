import { checkImpersonationPair } from "@bloxswaps/common";
import { BotTradeStatus } from "@bloxswaps/database";
import { Injectable } from "@nestjs/common";
import { isFirstInWindow } from "../../../../common/utils/discord-notification";
import {
  BLOCK_WARN_MESSAGE,
  IMPERSONATION_ALERT_WINDOW_MS,
} from "../../../../constants/bot.constants";
import {
  IMPERSONATION_ALERTS_WEBHOOK,
  PLAYER_STATS_WEBHOOK,
} from "../../../../constants/webhook.constants";
import { RobloxBlockQueueService } from "../../../roblox/roblox-block-queue.service";
import type { PlayerJoinedMessage } from "../../schemas";
import { BaseEventHandler } from "../base.handler";
import { HandlerContext } from "../handler-context.service";

/**
 * Handles player join events in the game
 */
@Injectable()
export class PlayerJoinedHandler extends BaseEventHandler<PlayerJoinedMessage> {
  readonly eventName = "player_joined";

  constructor(
    ctx: HandlerContext,
    private readonly robloxBlockQueueService: RobloxBlockQueueService,
  ) {
    super(ctx);
  }

  async handle(message: PlayerJoinedMessage) {
    const { botId, displayName, username, playerId } = message;

    this.log("info", "Player joined", {
      botId,
      displayName,
      username,
      playerId: String(playerId),
    });

    const bot = await this.ctx.prisma.bot.findUnique({ where: { id: botId } });
    this.ctx.notificationService.queueDiscordNotification(
      `**Player Joined**\n` +
        `**Player:** ${username} (${displayName})\n` +
        `**Player ID:** ${playerId}\n` +
        `**Bot:** ${bot?.name ?? botId}`,
      PLAYER_STATS_WEBHOOK,
    );

    const { user, userTrade, recentRequestId } =
      await this.getPlayerTradeStatus(playerId.toString());

    const impersonation = checkImpersonationPair(username, displayName);
    const isLikelyImpersonator = impersonation.isImpersonator;

    const isBot = await this.ctx.prisma.bot.findUnique({
      where: { id: playerId.toString() },
    });
    const isBanned = await this.ctx.userService.isBanned(playerId.toString());
    const hasNoTradeOrInventoryRequest = !userTrade && !recentRequestId;

    if (!isBot && isLikelyImpersonator) {
      const isHighConfidence = impersonation.isCloseToBotName;
      const method = impersonation.method;
      const bot = await this.ctx.prisma.bot.findUnique({
        where: { id: botId },
      });
      if (
        isFirstInWindow(
          `impersonator:${botId}:${playerId}`,
          IMPERSONATION_ALERT_WINDOW_MS,
        )
      )
        this.ctx.notificationService.queueDiscordNotification(
          `**Impersonator Detected**\n` +
            `**Username:** ${username}\n` +
            `**Display Name:** ${displayName}\n` +
            `**Player ID:** ${playerId}\n` +
            `**Bot:** ${bot?.name ?? botId}\n` +
            `**Detection:** ${method}\n` +
            `**BloxSwaps User:** ${user ? "Yes" : "No"}\n` +
            `**Source:** player_joined`,
          IMPERSONATION_ALERTS_WEBHOOK,
        );
      if (isHighConfidence) {
        void this.ctx.userService
          .banByRobloxUserId(
            playerId.toString(),
            `Impersonation detected via player_joined (${method})`,
          )
          .catch((error) =>
            this.log("error", "Failed to ban impersonator", {
              playerId: String(playerId),
              error,
            }),
          );
        return this.robloxBlockQueueService.blockUserOnAllBots(
          playerId,
          true,
          true,
        );
      }
      if (!user)
        return this.robloxBlockQueueService.blockUserImmediately(
          playerId,
          botId,
          { isImpersonator: true },
        );
    }

    const isBlockable =
      (hasNoTradeOrInventoryRequest || isBanned || !user) && !isBot;

    if (isBlockable) {
      this.log("info", "Checking if user should be blocked", {
        robloxUsername: username,
        displayName,
        playerId: String(playerId),
        isLikelyImpersonator: String(isLikelyImpersonator),
      });

      if (isBanned)
        return this.robloxBlockQueueService.blockUserOnAllBots(playerId);
      return this.robloxBlockQueueService.blockUser(playerId, botId);
    }

    // Refresh this allowed user's stored profile from Roblox — throttled, non-blocking
    if (user)
      void this.ctx.userService
        .syncUserIdentityIfStale(user, playerId, username, displayName)
        .catch((error) =>
          this.log("error", "Failed to sync user identity", {
            playerId: String(playerId),
            error,
          }),
        );

    const joinedLeg = userTrade?.botTrades.find(
      (bt) => bt.botId === botId && bt.status === BotTradeStatus.IN_PROGRESS,
    );
    if (userTrade && joinedLeg)
      await this.ctx.tradeService.markBotTradeJoined(userTrade, joinedLeg.id);

    if (user && recentRequestId) {
      this.log("info", "Requesting inventory for user", {
        robloxUsername: username,
      });

      // Fire-and-forget — a slow inventory round-trip must not stall the join.
      // `username` is the live name off this join event, so it is the right one to address in-game.
      void this.fetchAndUpdateUserInventory(botId, user.id, username);
      if (!userTrade) {
        this.robloxBlockQueueService.addDelayedBlock(playerId, botId);
        setTimeout(() => {
          this.ctx.gameSessionManager
            .getAllLobbyPlayers(botId)
            .then((players) => {
              if (players.some((player) => player.username === username))
                this.ctx.gameSessionManager
                  .sendUserMessage(
                    botId,
                    "chat_message",
                    username,
                    `Your inventory has been fetched. ${BLOCK_WARN_MESSAGE}`,
                  )
                  .catch((err: unknown) =>
                    this.logger.error(
                      "Failed to send inventory fetched message",
                      err,
                    ),
                  );
            })
            .catch((err: unknown) =>
              this.logger.error("Failed to get lobby players", err),
            );
        }, 10000);
      }
    }
  }

  async validate(message: PlayerJoinedMessage): Promise<boolean> {
    if (
      !message.botId ||
      !message.playerId ||
      !message.displayName ||
      !message.username
    ) {
      this.log("info", "Missing required fields in player joined message", {
        hasBotId: String(!!message.botId),
        hasPlayerId: String(!!message.playerId),
        hasDisplayName: String(!!message.displayName),
        hasUsername: String(!!message.username),
      });
      return false;
    }

    return true;
  }
}
