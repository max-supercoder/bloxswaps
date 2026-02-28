import { botManager } from '../../../../bot-management/index.js';
import { sendDiscordNotification } from '../../../../bot-management/utils/notify.js';
import { BLOCK_WARN_MESSAGE } from '../../../../constants/bot.constants.js';
import { IMPERSONATION_ALERTS_WEBHOOK } from '../../../../constants/webhook.constants.js';
import { robloxBlockQueueService } from '../../../../services/roblox-block-queue.service.js';
import type { PlayerJoinedMessage } from '../../schemas/index.js';
import { checkImpersonation } from '../../utils/impersonation-detection.js';
import { BaseEventHandler } from '../base-handler.js';

/**
 * Handles player join events in the game
 */
export class PlayerJoinedHandler extends BaseEventHandler<PlayerJoinedMessage> {
  readonly eventName = 'player_joined';

  async handle(message: PlayerJoinedMessage) {
    try {
      const { botId, displayName, username, playerId } = message;

      this.log('info', `Player joined`, { botId, displayName, username, playerId });

      // Check if this player is a registered user
      const user = await this.userService.getUser(username);

      // Check if user has an active trade
      const userTrade = await this.tradeService.getUserTrade(username);

      // Check if user needs inventory request
      const { recentRequestId } = await this.inventoryService.recentInventoryRequest(username);

      const usernameCheck = checkImpersonation(username);
      const displayNameCheck = checkImpersonation(displayName);
      const isLikelyImpersonator = usernameCheck.isImpersonator || displayNameCheck.isImpersonator;

      const isBot = await botManager.db.getBotById(playerId.toString());

      const isBanned = await this.userService.isBanned(playerId.toString());

      const hasNoTradeOrInventoryRequest = !userTrade && !recentRequestId;

      if (!isBot && isLikelyImpersonator) {
        const match = usernameCheck.isImpersonator ? usernameCheck : displayNameCheck;
        const isHighConfidence = match.isCloseToBotName;
        const method = match.isCloseToBotName
          ? (match.hasCore && match.hasSwap ? 'pattern+editdist' : 'editdist')
          : 'pattern';
        const bot = await botManager.db.getBotById(botId);
        void sendDiscordNotification(
          `**Impersonator Detected**\n` +
          `**Username:** ${username}\n` +
          `**Display Name:** ${displayName}\n` +
          `**Player ID:** ${playerId}\n` +
          `**Bot:** ${bot?.name ?? botId}\n` +
          `**Detection:** ${method}\n` +
          `**BloxSwaps User:** ${user ? 'Yes' : 'No'}\n` +
          `**Source:** player_joined`,
          IMPERSONATION_ALERTS_WEBHOOK,
        );
        if (isHighConfidence) {
          return robloxBlockQueueService.blockUserOnAllBots(playerId, true);
        }
        // Pattern-only + unregistered: block on this bot
        if (!user) {
          return robloxBlockQueueService.blockUserImmediately(playerId, botId);
        }
      }

      const isBlockable =
        (hasNoTradeOrInventoryRequest || isBanned || !user) && !isBot;

      // If user has no active trade and no inventory request, block them (unless they're an admin or a bot)
      if (isBlockable) {
        this.log('info', `Checking if user should be blocked`, {
          robloxUsername: username,
          displayName,
          playerId,
          isLikelyImpersonator,
        });

        // Banned users get blocked on every bot so they can't enter any lobby
        if (isBanned) {
          return robloxBlockQueueService.blockUserOnAllBots(playerId);
        }

        return robloxBlockQueueService.blockUser(playerId, botId);
      }

      // Handle inventory request
      if (recentRequestId) {
        this.log('info', `Requesting inventory for user`, { robloxUsername: username });

        // wait 10 seconds for the user to load and send them the message

        await this.fetchAndUpdateUserInventory(botId, username);
        if (!userTrade) {
          robloxBlockQueueService.addDelayedBlock(playerId, botId);
          setTimeout(async () => {
            const players = await this.gameSessionManager.getAllLobbyPlayers(botId);

            if (players.some((player) => player.username === username))
              this.gameSessionManager.sendUserMessage(
                botId,
                'chat_message',
                username,
                `Your inventory has been fetched. ${BLOCK_WARN_MESSAGE}`
              );
          }, 10000);
        }
      }
    } catch (error) {
      this.log('error', `Error handling player joined event`, { error });
    }
  }

  async validate(message: PlayerJoinedMessage): Promise<boolean> {
    if (!message.botId || !message.playerId || !message.displayName || !message.username) {
      this.log('info', 'Missing required fields in player joined message', {
        hasBotId: !!message.botId,
        hasPlayerId: !!message.playerId,
        hasDisplayName: !!message.displayName,
        hasUsername: !!message.username,
      });
      return false;
    }

    return true;
  }
}
